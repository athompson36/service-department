/**
 * Bookkeeping Service Unit Tests
 */

import {
  categorizeTransaction,
  reconcileTransactions,
} from '../../services/bookkeepingService';
import { executeAgentTask } from '../../services/aiAgentService';
import prisma from '../../lib/prisma';
import { createMockInvoice, createMockPayment } from '../utils/mockFactories';

jest.mock('../../services/aiAgentService');
jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    invoice: {
      findMany: jest.fn(),
    },
    payment: {
      findMany: jest.fn(),
    },
  },
}));

describe('BookkeepingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('categorizeTransaction', () => {
    it('should categorize income transaction', async () => {
      const mockResponse = JSON.stringify({
        category: 'Service Revenue',
        accountCode: 'REVENUE',
        taxDeductible: false,
        notes: 'Customer payment for services',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeTransaction({
        description: 'Payment from customer',
        amount: 1000.00,
        type: 'income',
        date: new Date('2025-12-18'),
      });

      expect(result.category).toBe('Service Revenue');
      expect(result.accountCode).toBe('REVENUE');
      expect(result.taxDeductible).toBe(false);
    });

    it('should categorize expense transaction', async () => {
      const mockResponse = JSON.stringify({
        category: 'Materials',
        accountCode: 'COGS',
        taxDeductible: true,
        notes: 'Material purchase',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeTransaction({
        description: 'Wire purchase',
        amount: 50.00,
        type: 'expense',
        date: new Date('2025-12-18'),
      });

      expect(result.category).toBe('Materials');
      expect(result.accountCode).toBe('COGS');
      expect(result.taxDeductible).toBe(true);
    });

    it('should default values on error', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await categorizeTransaction({
        description: 'Test transaction',
        amount: 100.00,
        type: 'expense',
        date: new Date('2025-12-18'),
      });

      expect(result.category).toBe('Uncategorized');
      expect(result.accountCode).toBe('OTHER');
      expect(result.taxDeductible).toBe(false);
    });
  });

  describe('reconcileTransactions', () => {
    it('should reconcile matched transactions', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
        payments: [
          createMockPayment({ amount: 100.00 }),
        ],
      });

      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([mockInvoice]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);

      const startDate = new Date('2025-12-01');
      const endDate = new Date('2025-12-31');

      const result = await reconcileTransactions(startDate, endDate);

      expect(result.matched).toBe(1);
      expect(result.unmatched).toBe(0);
      expect(result.discrepancies).toEqual([]);
    });

    it('should detect payment discrepancies', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        total: 100.00,
        payments: [
          createMockPayment({ amount: 50.00 }), // Only half paid
        ],
      });

      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([mockInvoice]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);

      const startDate = new Date('2025-12-01');
      const endDate = new Date('2025-12-31');

      const result = await reconcileTransactions(startDate, endDate);

      expect(result.matched).toBe(0);
      expect(result.discrepancies.length).toBeGreaterThan(0);
      expect(result.discrepancies[0].type).toBe('invoice_payment_mismatch');
    });

    it('should handle empty period', async () => {
      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([]);

      const startDate = new Date('2025-12-01');
      const endDate = new Date('2025-12-31');

      const result = await reconcileTransactions(startDate, endDate);

      expect(result.matched).toBe(0);
      expect(result.unmatched).toBe(0);
      expect(result.discrepancies).toEqual([]);
    });
  });
});

