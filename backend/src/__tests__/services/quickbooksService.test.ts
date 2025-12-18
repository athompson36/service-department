/**
 * QuickBooks Service Unit Tests
 */

import {
  initializeQuickBooksClient,
  isQuickBooksConfigured,
  exportInvoiceToQuickBooks,
  getChartOfAccounts,
} from '../../services/quickbooksService';
import prisma from '../../lib/prisma';
import { createMockInvoice } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    invoice: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('node-quickbooks', () => {
  return jest.fn().mockImplementation(() => ({
    createInvoice: jest.fn(),
    findAccounts: jest.fn(),
  }));
});

describe('QuickBooksService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initializeQuickBooksClient', () => {
    it('should initialize QuickBooks client', () => {
      initializeQuickBooksClient(
        'test-consumer-key',
        'test-consumer-secret',
        'test-oauth-token',
        'test-oauth-token-secret',
        'test-realm-id',
        true
      );

      expect(isQuickBooksConfigured()).toBe(true);
    });
  });

  describe('isQuickBooksConfigured', () => {
    it('should return false when not configured', () => {
      // Reset by not initializing
      expect(isQuickBooksConfigured()).toBe(false);
    });
  });

  describe('exportInvoiceToQuickBooks', () => {
    it('should export invoice to QuickBooks', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        invoiceNumber: 'INV-001',
        total: 100.00,
        lineItemsJson: JSON.stringify([
          { description: 'Test Item', quantity: 1, unitPrice: 100.00, total: 100.00, type: 'service' },
        ]),
        quickbooksId: null,
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);

      const QuickBooks = require('node-quickbooks');
      const mockClient = new QuickBooks();
      mockClient.createInvoice.mockImplementation((invoice: any, callback: any) => {
        callback(null, { Id: 'qb-invoice-123' });
      });

      initializeQuickBooksClient(
        'test-key',
        'test-secret',
        'test-token',
        'test-token-secret',
        'test-realm',
        true
      );

      (prisma.invoice.update as jest.Mock).mockResolvedValue({
        ...mockInvoice,
        quickbooksId: 'qb-invoice-123',
      });

      const result = await exportInvoiceToQuickBooks('invoice-1');

      expect(result).toHaveProperty('quickbooksId');
      expect(result).toHaveProperty('syncStatus', 'synced');
    });

    it('should throw error if invoice not found', async () => {
      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(exportInvoiceToQuickBooks('non-existent')).rejects.toThrow('Invoice not found');
    });

    it('should throw error if invoice already synced', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        quickbooksId: 'qb-123',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);

      await expect(exportInvoiceToQuickBooks('invoice-1')).rejects.toThrow('already synced');
    });
  });

  describe('getChartOfAccounts', () => {
    it('should get chart of accounts', async () => {
      const QuickBooks = require('node-quickbooks');
      const mockClient = new QuickBooks();
      mockClient.findAccounts.mockImplementation((query: any, callback: any) => {
        callback(null, {
          QueryResponse: {
            Account: [
              { Id: '1', Name: 'Service Revenue', AccountType: 'Income' },
              { Id: '2', Name: 'Materials', AccountType: 'Cost of Goods Sold' },
            ],
          },
        });
      });

      initializeQuickBooksClient(
        'test-key',
        'test-secret',
        'test-token',
        'test-token-secret',
        'test-realm',
        true
      );

      const accounts = await getChartOfAccounts();

      expect(accounts).toBeInstanceOf(Array);
      expect(accounts.length).toBeGreaterThan(0);
    });
  });
});

