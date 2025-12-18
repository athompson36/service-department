/**
 * Reconciliation Service Unit Tests
 */

import {
  generateReconciliationReport,
  getInvoicesNeedingReconciliation,
  getSupplierInvoicesNeedingReconciliation,
} from '../../services/reconciliationService';
import prisma from '../../lib/prisma';
import { createMockInvoice, createMockSupplierInvoice } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    invoice: {
      findMany: jest.fn(),
    },
    supplierInvoice: {
      findMany: jest.fn(),
    },
    payment: {
      findMany: jest.fn(),
    },
  },
}));

describe('ReconciliationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getInvoicesNeedingReconciliation', () => {
    it('should get invoices needing reconciliation', async () => {
      const mockInvoices = [
        createMockInvoice({
          id: 'invoice-1',
          status: 'issued',
          total: 100.00,
        }),
      ];

      (prisma.invoice.findMany as jest.Mock).mockResolvedValue(mockInvoices);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);

      const invoices = await getInvoicesNeedingReconciliation();

      expect(invoices).toBeInstanceOf(Array);
    });

    it('should identify invoices with payment discrepancies', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
      });

      const mockPayment = {
        id: 'payment-1',
        invoiceId: 'invoice-1',
        amount: 50.00, // Only half paid
      };

      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([mockInvoice]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([mockPayment]);

      const invoices = await getInvoicesNeedingReconciliation();

      expect(invoices.length).toBeGreaterThan(0);
    });
  });

  describe('getSupplierInvoicesNeedingReconciliation', () => {
    it('should get supplier invoices needing reconciliation', async () => {
      const mockSupplierInvoices = [
        createMockSupplierInvoice({
          id: 'supplier-invoice-1',
          status: 'unpaid',
        }),
      ];

      (prisma.supplierInvoice.findMany as jest.Mock).mockResolvedValue(mockSupplierInvoices);

      const invoices = await getSupplierInvoicesNeedingReconciliation();

      expect(invoices).toBeInstanceOf(Array);
    });
  });

  describe('generateReconciliationReport', () => {
    it('should generate reconciliation report', async () => {
      const startDate = new Date('2025-12-01');
      const endDate = new Date('2025-12-31');

      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.supplierInvoice.findMany as jest.Mock).mockResolvedValue([]);

      const report = await generateReconciliationReport(startDate, endDate);

      expect(report).toHaveProperty('period');
      expect(report).toHaveProperty('customerInvoices');
      expect(report).toHaveProperty('supplierInvoices');
      expect(report).toHaveProperty('discrepancies');
    });
  });
});

