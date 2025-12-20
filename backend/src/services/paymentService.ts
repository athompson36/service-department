/**
 * Payment Service
 * 
 * Handles customer payment matching and supplier payment scheduling
 */

import prisma from '../lib/prisma';
import { publishWebhookEvent } from './webhookService';
import { logger } from '../utils/logger';

export interface PaymentMatchResult {
  invoice: any;
  matched: boolean;
  amountMatched: number;
  remainingBalance: number;
}

/**
 * Match a customer payment to an invoice
 */
export async function matchPaymentToInvoice(
  invoiceId: string,
  paymentAmount: number
): Promise<PaymentMatchResult> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  const invoiceTotal = parseFloat(invoice.total.toString());
  const amountMatched = Math.min(paymentAmount, invoiceTotal);
  const remainingBalance = invoiceTotal - amountMatched;

  // Update invoice status if fully paid
  if (remainingBalance <= 0.01) { // Allow for rounding
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'paid',
        paidAt: new Date(),
      },
    });

    // Update job status to paid
    await prisma.job.update({
      where: { id: invoice.jobId },
      data: {
        status: 'paid',
      },
    });

    // Publish webhook event
    try {
      await publishWebhookEvent('invoice.paid', {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        jobId: invoice.jobId,
        total: Number(invoice.total),
        paidAmount: Number(invoice.total),
      }, 'payment.invoice_paid');
    } catch (error) {
      logger.error('Error publishing invoice.paid webhook', error instanceof Error ? error : new Error(String(error)));
    }
  }

  return {
    invoice,
    matched: true,
    amountMatched,
    remainingBalance: Math.max(0, remainingBalance),
  };
}

/**
 * Schedule supplier payments for a job after customer payment
 */
export async function scheduleSupplierPaymentsForJob(jobId: string): Promise<{
  scheduled: any[];
  totalAmount: number;
}> {
  // Find all supplier invoices linked to this job through purchase orders
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      purchaseOrders: {
        include: {
          supplierInvoices: {
            where: {
              status: 'unpaid',
            },
            include: {
              supplier: true,
            },
          },
        },
      },
    },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  const scheduledInvoices: any[] = [];
  let totalAmount = 0;

  // Find all unpaid supplier invoices linked to this job's POs
  for (const po of job.purchaseOrders) {
    for (const supplierInvoice of po.supplierInvoices) {
      if (supplierInvoice.status === 'unpaid') {
        // Schedule the supplier invoice for payment
        const updated = await prisma.supplierInvoice.update({
          where: { id: supplierInvoice.id },
          data: {
            status: 'scheduled',
          },
          include: {
            supplier: true,
            po: {
              include: {
                job: {
                  select: {
                    id: true,
                    jobNumber: true,
                  },
                },
              },
            },
          },
        });

        scheduledInvoices.push(updated);
        totalAmount += parseFloat(supplierInvoice.amount.toString());
      }
    }
  }

  return {
    scheduled: scheduledInvoices,
    totalAmount,
  };
}

/**
 * Calculate cash flow data
 */
export async function calculateCashFlow(options: {
  startDate?: Date;
  endDate?: Date;
} = {}): Promise<{
  accountsReceivable: number;
  accountsPayable: number;
  scheduledPayments: number;
  netCashFlow: number;
  upcomingPayments: any[];
  upcomingReceivables: any[];
}> {
  const startDate = options.startDate || new Date();
  const endDate = options.endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days from now

  // Calculate Accounts Receivable (unpaid customer invoices)
  const unpaidInvoices = await prisma.invoice.findMany({
    where: {
      status: {
        in: ['sent'],
      },
    },
    select: {
      total: true,
      dueDate: true,
      invoiceNumber: true,
      job: {
        select: {
          jobNumber: true,
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  const accountsReceivable = unpaidInvoices.reduce((sum: any, inv: any) => {
    return sum + parseFloat(inv.total.toString());
  }, 0);

  // Calculate Accounts Payable (unpaid supplier invoices)
  const unpaidSupplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      status: {
        in: ['unpaid', 'scheduled'],
      },
    },
    select: {
      amount: true,
      dueDate: true,
      invoiceNumber: true,
      status: true,
      supplier: {
        select: {
          name: true,
        },
      },
    },
  });

  const accountsPayable = unpaidSupplierInvoices.reduce((sum: any, inv: any) => {
    return sum + parseFloat(inv.amount.toString());
  }, 0);

  // Calculate scheduled payments (supplier invoices scheduled for payment)
  const scheduledPayments = unpaidSupplierInvoices
    .filter((inv: any) => inv.status === 'scheduled')
    .reduce((sum: any, inv: any) => {
      return sum + parseFloat(inv.amount.toString());
    }, 0);

  // Get upcoming payments (scheduled supplier invoices due soon)
  const upcomingPayments = await prisma.supplierInvoice.findMany({
    where: {
      status: 'scheduled',
      dueDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      supplier: true,
      po: {
        include: {
          job: {
            select: {
              jobNumber: true,
              customer: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: {
      dueDate: 'asc',
    },
  });

  // Get upcoming receivables (customer invoices due soon)
  const upcomingReceivables = await prisma.invoice.findMany({
    where: {
      status: 'sent',
      dueDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      job: {
        select: {
          jobNumber: true,
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
      billingProfile: {
        select: {
          billingName: true,
        },
      },
    },
    orderBy: {
      dueDate: 'asc',
    },
  });

  const netCashFlow = accountsReceivable - accountsPayable;

  return {
    accountsReceivable,
    accountsPayable,
    scheduledPayments,
    netCashFlow,
    upcomingPayments,
    upcomingReceivables,
  };
}

