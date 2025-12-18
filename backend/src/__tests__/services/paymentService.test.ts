/**
 * Payment Service Unit Tests
 */

import {
  matchPaymentToInvoice,
  scheduleSupplierPaymentsForJob,
} from '../../services/paymentService';
import prisma from '../../lib/prisma';
import { createMockInvoice, createMockJob } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    invoice: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    job: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    purchaseOrder: {
      findMany: jest.fn(),
    },
    supplierInvoice: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
  },
}));

describe('PaymentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('matchPaymentToInvoice', () => {
    it('should match payment to invoice correctly', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
        status: 'draft',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);
      (prisma.invoice.update as jest.Mock).mockResolvedValue(mockInvoice);

      const result = await matchPaymentToInvoice('invoice-1', 100.00);

      expect(result.matched).toBe(true);
      expect(result.amountMatched).toBe(100.00);
      expect(result.remainingBalance).toBe(0);
    });

    it('should handle partial payment', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
        status: 'draft',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);

      const result = await matchPaymentToInvoice('invoice-1', 50.00);

      expect(result.matched).toBe(true);
      expect(result.amountMatched).toBe(50.00);
      expect(result.remainingBalance).toBe(50.00);
      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });

    it('should update invoice status when fully paid', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        jobId: 'job-1',
        total: 100.00,
        status: 'draft',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);
      (prisma.invoice.update as jest.Mock).mockResolvedValue({
        ...mockInvoice,
        status: 'paid',
      });
      (prisma.job.update as jest.Mock).mockResolvedValue(createMockJob());

      const result = await matchPaymentToInvoice('invoice-1', 100.00);

      expect(result.remainingBalance).toBeLessThanOrEqual(0.01);
      expect(prisma.invoice.update).toHaveBeenCalledWith({
        where: { id: 'invoice-1' },
        data: {
          status: 'paid',
          paidAt: expect.any(Date),
        },
      });
      expect(prisma.job.update).toHaveBeenCalledWith({
        where: { id: 'job-1' },
        data: { status: 'paid' },
      });
    });

    it('should throw error if invoice not found', async () => {
      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(matchPaymentToInvoice('non-existent', 100.00)).rejects.toThrow(
        'Invoice not found'
      );
    });

    it('should handle overpayment correctly', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
        status: 'draft',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);

      const result = await matchPaymentToInvoice('invoice-1', 150.00);

      expect(result.amountMatched).toBe(100.00);
      expect(result.remainingBalance).toBe(0);
    });
  });

  describe('scheduleSupplierPaymentsForJob', () => {
    it('should schedule supplier payments for job', async () => {
      const mockJob = createMockJob({
        id: 'job-1',
        purchaseOrders: [
          {
            id: 'po-1',
            supplierInvoices: [
              {
                id: 'supplier-invoice-1',
                status: 'unpaid',
                amount: 50.00,
                supplier: { id: 'supplier-1', name: 'Test Supplier' },
              },
            ],
          },
        ],
      });

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
      (prisma.supplierInvoice.update as jest.Mock).mockResolvedValue({
        id: 'supplier-invoice-1',
        status: 'scheduled',
      });

      const result = await scheduleSupplierPaymentsForJob('job-1');

      expect(result.scheduled.length).toBeGreaterThan(0);
      expect(result.totalAmount).toBeGreaterThan(0);
    });

    it('should throw error if job not found', async () => {
      (prisma.job.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(scheduleSupplierPaymentsForJob('non-existent')).rejects.toThrow(
        'Job not found'
      );
    });

    it('should handle job with no supplier invoices', async () => {
      const mockJob = createMockJob({
        id: 'job-1',
        purchaseOrders: [],
      });

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);

      const result = await scheduleSupplierPaymentsForJob('job-1');

      expect(result.scheduled).toEqual([]);
      expect(result.totalAmount).toBe(0);
    });
  });
});

