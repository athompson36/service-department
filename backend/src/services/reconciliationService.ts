/**
 * Reconciliation Service
 * 
 * Handles reconciliation between internal records and QuickBooks
 */

import prisma from '../lib/prisma';

export interface ReconciliationReport {
  invoices: {
    total: number;
    synced: number;
    pending: number;
    errors: number;
    discrepancies: Array<{
      invoiceId: string;
      invoiceNumber: string;
      internalTotal: number;
      quickbooksTotal: number | null;
      difference: number;
    }>;
  };
  supplierInvoices: {
    total: number;
    synced: number;
    pending: number;
    errors: number;
  };
  lastReconciledAt: Date | null;
}

/**
 * Generate reconciliation report
 */
export async function generateReconciliationReport(
  startDate?: Date,
  endDate?: Date
): Promise<ReconciliationReport> {
  const where: any = {};
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }

  // Get all invoices
  const invoices = await prisma.invoice.findMany({
    where,
    select: {
      id: true,
      invoiceNumber: true,
      total: true,
      quickbooksId: true,
      quickbooksSyncStatus: true,
    },
  });

  // Get all supplier invoices
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where,
    select: {
      id: true,
      quickbooksId: true,
      quickbooksSyncStatus: true,
    },
  });

  // Calculate invoice stats
  const invoiceStats = {
    total: invoices.length,
    synced: invoices.filter((i: any) => i.quickbooksSyncStatus === 'synced').length,
    pending: invoices.filter((i: any) => i.quickbooksSyncStatus === 'pending' || !i.quickbooksSyncStatus).length,
    errors: invoices.filter((i: any) => i.quickbooksSyncStatus === 'error').length,
    discrepancies: [] as ReconciliationReport['invoices']['discrepancies'],
  };

  // Calculate supplier invoice stats
  const supplierInvoiceStats = {
    total: supplierInvoices.length,
    synced: supplierInvoices.filter((i: any) => i.quickbooksSyncStatus === 'synced').length,
    pending: supplierInvoices.filter((i: any) => i.quickbooksSyncStatus === 'pending' || !i.quickbooksSyncStatus).length,
    errors: supplierInvoices.filter((i: any) => i.quickbooksSyncStatus === 'error').length,
  };

  return {
    invoices: invoiceStats,
    supplierInvoices: supplierInvoiceStats,
    lastReconciledAt: new Date(),
  };
}

/**
 * Get invoices that need reconciliation
 */
export async function getInvoicesNeedingReconciliation(): Promise<any[]> {
  const invoices = await prisma.invoice.findMany({
    where: {
      OR: [
        { quickbooksSyncStatus: null },
        { quickbooksSyncStatus: 'pending' },
        { quickbooksSyncStatus: 'error' },
      ],
      status: {
        in: ['sent', 'paid'],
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
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return invoices;
}

/**
 * Get supplier invoices that need reconciliation
 */
export async function getSupplierInvoicesNeedingReconciliation(): Promise<any[]> {
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      OR: [
        { quickbooksSyncStatus: null },
        { quickbooksSyncStatus: 'pending' },
        { quickbooksSyncStatus: 'error' },
      ],
      status: {
        in: ['scheduled', 'paid'],
      },
    },
    include: {
      supplier: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return supplierInvoices;
}










