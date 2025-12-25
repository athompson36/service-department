/**
 * QuickBooks Service
 * 
 * Handles QuickBooks Online API integration for financial data sync
 * 
 * ⚠️ MIGRATION NOTE: This service currently uses 'node-quickbooks' which has security vulnerabilities.
 * A migration guide is available in scripts/QUICKBOOKS_MIGRATION.md
 * The new package '@apigrate/quickbooks' uses OAuth 2.0 and requires authentication flow changes.
 */

let QuickBooks: any = null;
try {
  QuickBooks = require('node-quickbooks');
} catch (error) {
  console.warn('[QuickBooksService] node-quickbooks not installed. QuickBooks features will be unavailable.');
}

import prisma from '../lib/prisma';

let qbClient: any = null;

/**
 * Initialize QuickBooks client
 */
export function initializeQuickBooksClient(
  consumerKey: string,
  consumerSecret: string,
  oauthToken: string,
  oauthTokenSecret: string,
  realmId: string,
  useSandbox: boolean = true
): void {
  qbClient = new QuickBooks(
    consumerKey,
    consumerSecret,
    oauthToken,
    oauthTokenSecret,
    realmId,
    useSandbox, // Use sandbox for development
    true, // enable logging
    '2.0', // minorversion
    '2.0', // refreshToken
    'refreshToken', // refreshToken
    null // callback URL
  );
}

/**
 * Check if QuickBooks is configured
 */
export function isQuickBooksConfigured(): boolean {
  return qbClient !== null;
}

/**
 * Get QuickBooks client (throws if not configured)
 */
function getQBClient(): QuickBooks {
  if (!qbClient) {
    throw new Error('QuickBooks client not initialized. Please configure QuickBooks credentials.');
  }
  return qbClient;
}

/**
 * Export invoice to QuickBooks
 */
export async function exportInvoiceToQuickBooks(invoiceId: string): Promise<{
  quickbooksId: string;
  syncStatus: string;
}> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
      billingProfile: true,
    },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  if (invoice.quickbooksId) {
    throw new Error('Invoice already synced to QuickBooks');
  }

  const client = getQBClient();
  const lineItems = Array.isArray(invoice.lineItemsJson)
    ? invoice.lineItemsJson
    : JSON.parse(invoice.lineItemsJson as string || '[]');

  // Build QuickBooks Invoice object
  const qbInvoice: any = {
    Line: lineItems.map((item: any) => ({
      Amount: item.total,
      DetailType: 'SalesItemLineDetail',
      SalesItemLineDetail: {
        ItemRef: {
          value: getItemRefForLineItem(item.type), // Map to QuickBooks item
        },
        Qty: item.quantity,
        UnitPrice: item.unitPrice,
      },
      Description: item.description,
    })),
    CustomerRef: {
      value: await getOrCreateCustomerInQB(invoice.job.customer, invoice.billingProfile),
    },
    TxnDate: invoice.issuedAt?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0],
    DueDate: invoice.dueDate?.toISOString().split('T')[0] || null,
    DocNumber: invoice.invoiceNumber,
    TotalAmt: parseFloat(invoice.total.toString()),
    Balance: invoice.status === 'paid' ? 0 : parseFloat(invoice.total.toString()),
  };

  return new Promise((resolve, reject) => {
    client.createInvoice(qbInvoice, (error: any, invoice: any) => {
      if (error) {
        console.error('Error creating invoice in QuickBooks:', error);
        // Update sync status to error
        prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            quickbooksSyncStatus: 'error',
          },
        }).catch(console.error);
        reject(new Error(`Failed to export invoice to QuickBooks: ${error.message || error}`));
        return;
      }

      // Update invoice with QuickBooks ID
      prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          quickbooksId: invoice.Id,
          quickbooksSyncStatus: 'synced',
          quickbooksSyncedAt: new Date(),
        },
      }).then(() => {
        resolve({
          quickbooksId: invoice.Id,
          syncStatus: 'synced',
        });
      }).catch(reject);
    });
  });
}

/**
 * Export supplier invoice (Bill) to QuickBooks
 */
export async function exportSupplierInvoiceToQuickBooks(supplierInvoiceId: string): Promise<{
  quickbooksId: string;
  syncStatus: string;
}> {
  const supplierInvoice = await prisma.supplierInvoice.findUnique({
    where: { id: supplierInvoiceId },
    include: {
      supplier: true,
    },
  });

  if (!supplierInvoice) {
    throw new Error('Supplier invoice not found');
  }

  if (supplierInvoice.quickbooksId) {
    throw new Error('Supplier invoice already synced to QuickBooks');
  }

  const client = getQBClient();

  // Build QuickBooks Bill object
  const qbBill: any = {
    VendorRef: {
      value: await getOrCreateVendorInQB(supplierInvoice.supplier),
    },
    TxnDate: new Date().toISOString().split('T')[0],
    DueDate: supplierInvoice.dueDate.toISOString().split('T')[0],
    DocNumber: supplierInvoice.invoiceNumber,
    TotalAmt: parseFloat(supplierInvoice.amount.toString()),
    Line: [
      {
        Amount: parseFloat(supplierInvoice.amount.toString()),
        DetailType: 'AccountBasedExpenseLineDetail',
        AccountBasedExpenseLineDetail: {
          AccountRef: {
            value: getExpenseAccountRef(), // Default expense account
          },
        },
        Description: `Supplier Invoice ${supplierInvoice.invoiceNumber}`,
      },
    ],
  };

  return new Promise((resolve, reject) => {
    client.createBill(qbBill, (error: any, bill: any) => {
      if (error) {
        console.error('Error creating bill in QuickBooks:', error);
        // Update sync status to error
        prisma.supplierInvoice.update({
          where: { id: supplierInvoiceId },
          data: {
            quickbooksSyncStatus: 'error',
          },
        }).catch(console.error);
        reject(new Error(`Failed to export supplier invoice to QuickBooks: ${error.message || error}`));
        return;
      }

      // Update supplier invoice with QuickBooks ID
      prisma.supplierInvoice.update({
        where: { id: supplierInvoiceId },
        data: {
          quickbooksId: bill.Id,
          quickbooksSyncStatus: 'synced',
          quickbooksSyncedAt: new Date(),
        },
      }).then(() => {
        resolve({
          quickbooksId: bill.Id,
          syncStatus: 'synced',
        });
      }).catch(reject);
    });
  });
}

/**
 * Get or create customer in QuickBooks
 */
async function getOrCreateCustomerInQB(customer: any, billingProfile: any | null): Promise<string> {
  const client = getQBClient();
  const customerName = billingProfile?.billingName || customer.name;

  return new Promise((resolve, reject) => {
    // Try to find existing customer
    const query = `SELECT * FROM Customer WHERE DisplayName = '${customerName.replace(/'/g, "''")}'`;
    client.query(query, (error: any, results: any) => {
      if (error) {
        reject(error);
        return;
      }

      if (results.QueryResponse?.Customer?.length > 0) {
        resolve(results.QueryResponse.Customer[0].Id);
        return;
      }

      // Create new customer
      const qbCustomer: any = {
        DisplayName: customerName,
        GivenName: customer.name.split(' ')[0] || customer.name,
        FamilyName: customer.name.split(' ').slice(1).join(' ') || '',
        PrimaryEmailAddr: {
          Address: billingProfile?.billingEmail || customer.primaryEmail || '',
        },
        PrimaryPhone: {
          FreeFormNumber: billingProfile?.billingPhone || customer.phone || '',
        },
      };

      if (billingProfile) {
        qbCustomer.BillAddr = {
          Line1: billingProfile.billingAddressLine1 || '',
          City: billingProfile.city || '',
          CountrySubDivisionCode: billingProfile.state || '',
          PostalCode: billingProfile.postalCode || '',
        };
      }

      client.createCustomer(qbCustomer, (error: any, customer: any) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(customer.Id);
      });
    });
  });
}

/**
 * Get or create vendor in QuickBooks
 */
async function getOrCreateVendorInQB(supplier: any): Promise<string> {
  const client = getQBClient();

  return new Promise((resolve, reject) => {
    // Try to find existing vendor
    const query = `SELECT * FROM Vendor WHERE DisplayName = '${supplier.name.replace(/'/g, "''")}'`;
    client.query(query, (error: any, results: any) => {
      if (error) {
        reject(error);
        return;
      }

      if (results.QueryResponse?.Vendor?.length > 0) {
        resolve(results.QueryResponse.Vendor[0].Id);
        return;
      }

      // Create new vendor
      const qbVendor: any = {
        DisplayName: supplier.name,
        PrimaryEmailAddr: {
          Address: supplier.contactEmail || '',
        },
        PrimaryPhone: {
          FreeFormNumber: supplier.contactPhone || '',
        },
      };

      client.createVendor(qbVendor, (error: any, vendor: any) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(vendor.Id);
      });
    });
  });
}

/**
 * Get chart of accounts from QuickBooks
 */
export async function getChartOfAccounts(): Promise<any[]> {
  const client = getQBClient();

  return new Promise((resolve, reject) => {
    client.findAccounts({}, (error: any, accounts: any) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(accounts.QueryResponse?.Account || []);
    });
  });
}

/**
 * Get item reference for line item type
 * This maps our line item types to QuickBooks items
 */
function getItemRefForLineItem(type: string): string {
  // TODO: Implement proper mapping based on chart of accounts
  // For now, return default service/item IDs
  // In production, this should be configurable
  const mapping: Record<string, string> = {
    material: '1', // Default material item
    labor: '2', // Default labor item
    service: '3', // Default service item
    other: '4', // Default other item
  };
  return mapping[type] || '4';
}

/**
 * Get expense account reference
 */
function getExpenseAccountRef(): string {
  // TODO: Make this configurable
  // Default expense account for supplier invoices
  return '1';
}

/**
 * Sync invoice payment status from QuickBooks
 */
export async function syncInvoicePaymentFromQuickBooks(invoiceId: string): Promise<any> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  if (!invoice.quickbooksId) {
    throw new Error('Invoice not synced to QuickBooks');
  }

  const client = getQBClient();
  const qbId = invoice.quickbooksId; // TypeScript now knows this is not null

  return new Promise((resolve, reject) => {
    client.getInvoice(qbId, (error: any, qbInvoice: any) => {
      if (error) {
        reject(error);
        return;
      }

      // Update invoice status based on QuickBooks balance
      const balance = parseFloat(qbInvoice.Balance || '0');
      const total = parseFloat(qbInvoice.TotalAmt || '0');

      let status = invoice.status;
      if (balance === 0 && total > 0) {
        status = 'paid';
      } else if (balance < total) {
        status = 'sent'; // Partially paid
      }

      prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          status,
          paidAt: balance === 0 ? new Date() : invoice.paidAt,
        },
      }).then(resolve).catch(reject);
    });
  });
}

/**
 * Import employees from QuickBooks
 * Fetches all employees from QuickBooks and creates/updates them in the database
 */
export async function importEmployeesFromQuickBooks(): Promise<{
  imported: number;
  updated: number;
  failed: number;
  results: Array<{
    quickbooksId: string;
    name: string;
    email?: string;
    status: 'created' | 'updated' | 'failed';
    error?: string;
  }>;
}> {
  const client = getQBClient();

  return new Promise((resolve, reject) => {
    // Query all employees from QuickBooks
    (client as any).findEmployees({}, async (error: any, employees: any) => {
      if (error) {
        reject(new Error(`Failed to fetch employees from QuickBooks: ${error.message || error}`));
        return;
      }

      const qbEmployees = employees.QueryResponse?.Employee || [];
      const results: Array<{
        quickbooksId: string;
        name: string;
        email?: string;
        status: 'created' | 'updated' | 'failed';
        error?: string;
      }> = [];

      let imported = 0;
      let updated = 0;
      let failed = 0;

      // Process each employee
      for (const qbEmployee of qbEmployees) {
        try {
          const employeeData: any = {
            name: qbEmployee.DisplayName || qbEmployee.GivenName + ' ' + (qbEmployee.FamilyName || ''),
            email: qbEmployee.PrimaryEmailAddr?.Address || `${qbEmployee.Id}@quickbooks.imported`,
            phone: qbEmployee.PrimaryPhone?.FreeFormNumber || null,
            role: 'staff',
            quickbooksEmployeeId: qbEmployee.Id,
            quickbooksSyncStatus: 'synced',
            quickbooksSyncedAt: new Date(),
            isActive: qbEmployee.Active !== false,
          };

          // Extract payroll information if available
          if (qbEmployee.EmployeeNumber) {
            employeeData.employeeId = qbEmployee.EmployeeNumber;
          }

          // Check if employee already exists by QuickBooks ID
          const existing = await prisma.user.findUnique({
            where: { quickbooksEmployeeId: qbEmployee.Id },
          });

          if (existing) {
            // Update existing employee
            await prisma.user.update({
              where: { id: existing.id },
              data: employeeData,
            });
            updated++;
            results.push({
              quickbooksId: qbEmployee.Id,
              name: employeeData.name,
              email: employeeData.email,
              status: 'updated',
            });
          } else {
            // Check if employee exists by email
            const existingByEmail = await prisma.user.findUnique({
              where: { email: employeeData.email },
            });

            if (existingByEmail) {
              // Update existing employee with QuickBooks ID
              await prisma.user.update({
                where: { id: existingByEmail.id },
                data: {
                  quickbooksEmployeeId: qbEmployee.Id,
                  quickbooksSyncStatus: 'synced',
                  quickbooksSyncedAt: new Date(),
                },
              });
              updated++;
              results.push({
                quickbooksId: qbEmployee.Id,
                name: employeeData.name,
                email: employeeData.email,
                status: 'updated',
              });
            } else {
              // Create new employee with API key
              const authModule = await import('../middleware/auth');
              const apiKey = await authModule.generateApiKey();
              const hashedKey = await authModule.hashApiKey(apiKey);

              // Create API key record
              const keyRecord = await prisma.apiKey.create({
                data: {
                  key: hashedKey,
                  name: `${employeeData.name}'s API Key (QuickBooks Import)`,
                  rateLimit: 1000,
                  isActive: true,
                },
              });

              // Create employee
              await prisma.user.create({
                data: {
                  ...employeeData,
                  apiKeyId: keyRecord.id,
                },
              });
              imported++;
              results.push({
                quickbooksId: qbEmployee.Id,
                name: employeeData.name,
                email: employeeData.email,
                status: 'created',
              });
            }
          }
        } catch (err: any) {
          failed++;
          results.push({
            quickbooksId: qbEmployee.Id || 'unknown',
            name: qbEmployee.DisplayName || 'Unknown',
            email: qbEmployee.PrimaryEmailAddr?.Address,
            status: 'failed',
            error: err.message || 'Unknown error',
          });
        }
      }

      resolve({
        imported,
        updated,
        failed,
        results,
      });
    });
  });
}

