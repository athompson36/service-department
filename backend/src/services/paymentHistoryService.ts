/**
 * Payment History Service
 * Enhanced payment history tracking and reporting
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const historyLogger = logger.withContext('PaymentHistoryService');

export interface PaymentHistoryEntry {
  id: string;
  type: 'customer' | 'supplier';
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  paidAt: Date;
  paymentMethod?: string;
  customerId?: string;
  customerName?: string;
  supplierId?: string;
  supplierName?: string;
  jobId?: string;
  jobNumber?: string;
  notes?: string;
  bankTransactionId?: string;
}

export interface PaymentHistorySummary {
  totalCustomerPayments: number;
  totalSupplierPayments: number;
  netCashFlow: number;
  customerPaymentCount: number;
  supplierPaymentCount: number;
  periodStart: Date;
  periodEnd: Date;
}

/**
 * Get comprehensive payment history
 */
export async function getPaymentHistory(options?: {
  startDate?: Date;
  endDate?: Date;
  type?: 'customer' | 'supplier' | 'all';
  customerId?: string;
  supplierId?: string;
  jobId?: string;
  limit?: number;
  offset?: number;
}): Promise<{
  payments: PaymentHistoryEntry[];
  total: number;
  summary: PaymentHistorySummary;
}> {
  historyLogger.debug('Getting payment history', { options });

  const startDate = options?.startDate || new Date(0); // Beginning of time
  const endDate = options?.endDate || new Date(); // Now
  const limit = options?.limit || 100;
  const offset = options?.offset || 0;

  const payments: PaymentHistoryEntry[] = [];

  // Get customer payments (from paid invoices)
  if (!options?.type || options.type === 'customer' || options.type === 'all') {
    const customerWhere: any = {
      status: 'paid',
      paidAt: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (options?.customerId) {
      customerWhere.job = { customerId: options.customerId };
    }
    if (options?.jobId) {
      customerWhere.jobId = options.jobId;
    }

    const customerInvoices = await prisma.invoice.findMany({
      where: customerWhere,
      include: {
        job: {
          include: {
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: { paidAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const invoice of customerInvoices) {
      if (invoice.paidAt) {
        payments.push({
          id: `customer-${invoice.id}`,
          type: 'customer',
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          amount: Number(invoice.total),
          paidAt: invoice.paidAt,
          customerId: invoice.job?.customer?.id,
          customerName: invoice.job?.customer?.name,
          jobId: invoice.jobId,
          jobNumber: invoice.job?.jobNumber || undefined,
        });
      }
    }
  }

  // Get supplier payments (from paid supplier invoices)
  if (!options?.type || options.type === 'supplier' || options.type === 'all') {
    const supplierWhere: any = {
      status: 'paid',
      updatedAt: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (options?.supplierId) {
      supplierWhere.supplierId = options.supplierId;
    }
    if (options?.jobId) {
      supplierWhere.po = { jobId: options.jobId };
    }

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: supplierWhere,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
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
      orderBy: { updatedAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const invoice of supplierInvoices) {
      payments.push({
        id: `supplier-${invoice.id}`,
        type: 'supplier',
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: Number(invoice.amount),
        paidAt: invoice.updatedAt, // Supplier invoices use updatedAt as paid date
        supplierId: invoice.supplier.id,
        supplierName: invoice.supplier.name,
        jobId: invoice.po?.jobId,
        jobNumber: invoice.po?.job?.jobNumber || undefined,
      });
    }
  }

  // Sort by date (most recent first)
  payments.sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime());

  // Calculate summary
  const customerPayments = payments.filter(p => p.type === 'customer');
  const supplierPayments = payments.filter(p => p.type === 'supplier');

  const totalCustomerPayments = customerPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalSupplierPayments = supplierPayments.reduce((sum, p) => sum + p.amount, 0);

  const summary: PaymentHistorySummary = {
    totalCustomerPayments,
    totalSupplierPayments,
    netCashFlow: totalCustomerPayments - totalSupplierPayments,
    customerPaymentCount: customerPayments.length,
    supplierPaymentCount: supplierPayments.length,
    periodStart: startDate,
    periodEnd: endDate,
  };

  // Get total count for pagination
  const [customerCount, supplierCount] = await Promise.all([
    options?.type === 'supplier' ? Promise.resolve(0) :
      prisma.invoice.count({
        where: {
          status: 'paid',
          paidAt: {
            gte: startDate,
            lte: endDate,
          },
          ...(options?.customerId && {
            job: { customerId: options.customerId },
          }),
          ...(options?.jobId && { jobId: options.jobId }),
        },
      }),
    options?.type === 'customer' ? Promise.resolve(0) :
      prisma.supplierInvoice.count({
        where: {
          status: 'paid',
          updatedAt: {
            gte: startDate,
            lte: endDate,
          },
          ...(options?.supplierId && { supplierId: options.supplierId }),
          ...(options?.jobId && { po: { jobId: options.jobId } }),
        },
      }),
  ]);

  const total = customerCount + supplierCount;

  historyLogger.info('Payment history retrieved', {
    paymentCount: payments.length,
    total,
    summary,
  });

  return {
    payments,
    total,
    summary,
  };
}

/**
 * Get payment history for a specific customer
 */
export async function getCustomerPaymentHistory(
  customerId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    limit?: number;
  }
): Promise<PaymentHistoryEntry[]> {
  const result = await getPaymentHistory({
    ...options,
    customerId,
    type: 'customer',
  });

  return result.payments;
}

/**
 * Get payment history for a specific job
 */
export async function getJobPaymentHistory(
  jobId: string
): Promise<{
  customerPayments: PaymentHistoryEntry[];
  supplierPayments: PaymentHistoryEntry[];
  totalReceived: number;
  totalPaid: number;
  net: number;
}> {
  const result = await getPaymentHistory({
    jobId,
    type: 'all',
  });

  const customerPayments = result.payments.filter(p => p.type === 'customer');
  const supplierPayments = result.payments.filter(p => p.type === 'supplier');

  const totalReceived = customerPayments.reduce((sum, p) => sum + p.amount, 0);
  const totalPaid = supplierPayments.reduce((sum, p) => sum + p.amount, 0);

  return {
    customerPayments,
    supplierPayments,
    totalReceived,
    totalPaid,
    net: totalReceived - totalPaid,
  };
}

/**
 * Get payment history summary for a date range
 */
export async function getPaymentHistorySummary(
  startDate: Date,
  endDate: Date
): Promise<PaymentHistorySummary> {
  const result = await getPaymentHistory({
    startDate,
    endDate,
    type: 'all',
  });

  return result.summary;
}

