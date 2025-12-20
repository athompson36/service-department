/**
 * QuickBooks Sync Service
 * Handles synchronization of payments, customers, and chart of accounts
 */

import * as quickbooksService from './quickbooksService';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { callServiceWithDegradation } from '../utils/gracefulDegradation';

const log = logger.withContext('QuickBooksSync');

export interface SyncResult {
  success: boolean;
  synced: number;
  errors: number;
  errorsList?: Array<{ id: string; error: string }>;
}

/**
 * Sync payments from QuickBooks
 */
export async function syncPaymentsFromQuickBooks(
  accountId?: string,
  startDate?: Date,
  endDate?: Date
): Promise<SyncResult> {
  log.info('Syncing payments from QuickBooks', { accountId, startDate, endDate });

  try {
    const result = await callServiceWithDegradation(
      async () => {
        // Get payments from QuickBooks
        // Note: This requires getPayments method in quickbooksService
        // For now, using placeholder - implement when QuickBooks API is available
        const qbPayments: Array<{
          id: string;
          invoiceNumber: string;
          amount: number;
          paymentDate: Date;
          paymentMethod?: string;
          referenceNumber?: string;
        }> = [];
        
        // TODO: Implement quickbooksService.getPayments()
        // const qbPayments = await quickbooksService.getPayments({
        //   accountId,
        //   startDate,
        //   endDate,
        // });

        let synced = 0;
        let errors = 0;
        const errorsList: Array<{ id: string; error: string }> = [];

        // Sync each payment
        for (const qbPayment of qbPayments) {
          try {
            // Find matching invoice in our system
            const invoice = await prisma.invoice.findFirst({
              where: {
                invoiceNumber: qbPayment.invoiceNumber,
              },
            });

            if (!invoice) {
              log.warn('Invoice not found for QuickBooks payment', {
                invoiceNumber: qbPayment.invoiceNumber,
              });
              errors++;
              errorsList.push({
                id: qbPayment.id,
                error: `Invoice not found: ${qbPayment.invoiceNumber}`,
              });
              continue;
            }

            // Check if payment already exists
            const existingPayment = await prisma.payment.findFirst({
              where: {
                invoiceId: invoice.id,
                amount: qbPayment.amount,
                paymentDate: qbPayment.paymentDate,
              },
            });

            if (existingPayment) {
              log.debug('Payment already exists', { paymentId: existingPayment.id });
              continue;
            }

            // Create payment record
            await prisma.payment.create({
              data: {
                invoiceId: invoice.id,
                amount: qbPayment.amount,
                paymentDate: qbPayment.paymentDate,
                paymentMethod: qbPayment.paymentMethod || 'unknown',
                referenceNumber: qbPayment.referenceNumber,
                notes: `Synced from QuickBooks: ${qbPayment.id}`,
                status: 'completed',
              },
            });

            synced++;
          } catch (error: any) {
            errors++;
            errorsList.push({
              id: qbPayment.id,
              error: error.message || 'Unknown error',
            });
            log.error('Failed to sync payment', error instanceof Error ? error : new Error(String(error)));
          }
        }

        return { success: true, synced, errors, errorsList };
      },
      {
        serviceName: 'QuickBooks',
        operation: 'Payment Sync',
        retryOptions: { maxAttempts: 3 },
      }
    );

    return result;
  } catch (error: any) {
    log.error('Payment sync failed', error instanceof Error ? error : new Error(String(error)));
    return {
      success: false,
      synced: 0,
      errors: 0,
      errorsList: [{ id: 'sync', error: error.message }],
    };
  }
}

/**
 * Sync customers to QuickBooks
 */
export async function syncCustomersToQuickBooks(
  customerIds?: string[]
): Promise<SyncResult> {
  log.info('Syncing customers to QuickBooks', { customerIds });

  try {
    const customers = customerIds
      ? await prisma.customer.findMany({
          where: { id: { in: customerIds } },
        })
      : await prisma.customer.findMany();

    let synced = 0;
    let errors = 0;
    const errorsList: Array<{ id: string; error: string }> = [];

    for (const customer of customers) {
      try {
        await callServiceWithDegradation(
          async () => {
            // Note: This requires createOrUpdateCustomer method in quickbooksService
            // The quickbooksService already has getOrCreateCustomerInQB which is used internally
            // For now, using placeholder - implement when QuickBooks API is available
            // TODO: Implement quickbooksService.createOrUpdateCustomer() when QuickBooks API is configured
            // Example implementation would use getOrCreateCustomerInQB from quickbooksService
            log.debug('Customer sync placeholder', { customerId: customer.id });
          },
          {
            serviceName: 'QuickBooks',
            operation: 'Customer Sync',
            retryOptions: { maxAttempts: 2 },
          }
        );

        synced++;
      } catch (error: any) {
        errors++;
        errorsList.push({
          id: customer.id,
          error: error.message || 'Unknown error',
        });
        log.error('Failed to sync customer', error instanceof Error ? error : new Error(String(error)));
      }
    }

    return { success: errors === 0, synced, errors, errorsList };
  } catch (error: any) {
    log.error('Customer sync failed', error instanceof Error ? error : new Error(String(error)));
    return {
      success: false,
      synced: 0,
      errors: 0,
      errorsList: [{ id: 'sync', error: error.message }],
    };
  }
}

/**
 * Map chart of accounts
 */
export interface ChartOfAccountsMapping {
  accountCode: string;
  quickbooksAccountId: string;
  quickbooksAccountName: string;
  accountType: string;
}

/**
 * Get chart of accounts mapping
 */
export async function getChartOfAccountsMapping(): Promise<ChartOfAccountsMapping[]> {
  log.info('Fetching chart of accounts mapping');

  try {
    // Note: quickbooksService already has getChartOfAccounts() method
    // Use it when QuickBooks is configured
    const qbAccounts = await callServiceWithDegradation(
      async () => {
        return await quickbooksService.getChartOfAccounts();
      },
      {
        serviceName: 'QuickBooks',
        operation: 'Chart of Accounts',
        retryOptions: { maxAttempts: 2 },
      }
    );

    // Map QuickBooks accounts to our account codes
    // This would typically be stored in a mapping table
    const mapping: ChartOfAccountsMapping[] = qbAccounts.map((account) => ({
      accountCode: account.code || '',
      quickbooksAccountId: account.id,
      quickbooksAccountName: account.name,
      accountType: account.type || 'unknown',
    }));

    return mapping;
  } catch (error: any) {
    log.error('Failed to get chart of accounts mapping', error instanceof Error ? error : new Error(String(error)));
    return [];
  }
}

/**
 * Update chart of accounts mapping
 */
export async function updateChartOfAccountsMapping(
  mappings: ChartOfAccountsMapping[]
): Promise<void> {
  log.info('Updating chart of accounts mapping', { count: mappings.length });

  // Store mappings in database or configuration
  // For now, this is a placeholder - would need a mapping table in Prisma schema
  for (const mapping of mappings) {
    log.debug('Mapping account', {
      accountCode: mapping.accountCode,
      qbAccountId: mapping.quickbooksAccountId,
    });
  }

  // TODO: Store mappings in database
}

