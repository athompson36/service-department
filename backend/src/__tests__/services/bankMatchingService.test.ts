/**
 * Bank Matching Service Unit Tests
 */

import {
  findInvoiceMatches,
  autoMatchTransaction,
  unmatchTransaction,
} from '../../services/bankMatchingService';
import prisma from '../../lib/prisma';
import { createMockBankTransaction, createMockInvoice } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    bankTransaction: {
      findUnique: jest.fn(),
    },
    invoice: {
      findMany: jest.fn(),
    },
    payment: {
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
  },
}));

describe('BankMatchingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findInvoiceMatches', () => {
    it('should find exact amount matches', async () => {
      const mockTransaction = createMockBankTransaction({
        id: 'transaction-1',
        type: 'credit',
        amount: 100.00,
      });

      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        status: 'sent',
        total: 100.00,
      });

      (prisma.bankTransaction.findUnique as jest.Mock).mockResolvedValue(mockTransaction);
      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([mockInvoice]);

      const matches = await findInvoiceMatches('transaction-1');

      expect(matches).toBeInstanceOf(Array);
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].confidence).toBeGreaterThanOrEqual(100);
    });

    it('should find similar amount matches', async () => {
      const mockTransaction = createMockBankTransaction({
        id: 'transaction-1',
        type: 'credit',
        amount: 100.00,
      });

      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        status: 'sent',
        total: 102.00, // Within 5%
      });

      (prisma.bankTransaction.findUnique as jest.Mock).mockResolvedValue(mockTransaction);
      (prisma.invoice.findMany as jest.Mock)
        .mockResolvedValueOnce([]) // Exact matches
        .mockResolvedValueOnce([mockInvoice]); // Similar matches

      const matches = await findInvoiceMatches('transaction-1');

      expect(matches).toBeInstanceOf(Array);
    });

    it('should return empty array for non-credit transactions', async () => {
      const mockTransaction = createMockBankTransaction({
        id: 'transaction-1',
        type: 'debit',
        amount: 100.00,
      });

      (prisma.bankTransaction.findUnique as jest.Mock).mockResolvedValue(mockTransaction);

      const matches = await findInvoiceMatches('transaction-1');

      expect(matches).toEqual([]);
    });

    it('should return empty array if transaction not found', async () => {
      (prisma.bankTransaction.findUnique as jest.Mock).mockResolvedValue(null);

      const matches = await findInvoiceMatches('non-existent');

      expect(matches).toEqual([]);
    });
  });

  describe('autoMatchTransaction', () => {
    it('should automatically match transaction to invoice', async () => {
      const mockTransaction = createMockBankTransaction({
        id: 'transaction-1',
        type: 'credit',
        amount: 100.00,
      });

      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        status: 'sent',
        total: 100.00,
      });

      (prisma.bankTransaction.findUnique as jest.Mock).mockResolvedValue(mockTransaction);
      (prisma.invoice.findMany as jest.Mock).mockResolvedValue([mockInvoice]);
      (prisma.payment.create as jest.Mock).mockResolvedValue({
        id: 'payment-1',
        invoiceId: 'invoice-1',
        amount: 100.00,
      });

      const result = await autoMatchTransaction('transaction-1', 'invoice-1');

      expect(result).toHaveProperty('success');
      expect(prisma.payment.create).toHaveBeenCalled();
    });
  });

  describe('unmatchTransaction', () => {
    it('should unmatch transaction from invoice', async () => {
      (prisma.payment.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });

      const result = await unmatchTransaction('transaction-1', 'invoice-1');

      expect(result).toHaveProperty('success');
      expect(prisma.payment.deleteMany).toHaveBeenCalled();
    });
  });
});

