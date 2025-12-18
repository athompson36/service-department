/**
 * Receipt Service Unit Tests
 */

import {
  extractReceiptData,
  categorizeReceipt,
} from '../../services/receiptService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');

describe('ReceiptService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('extractReceiptData', () => {
    it('should extract receipt data from image', async () => {
      const mockResponse = JSON.stringify({
        merchant: 'Home Depot',
        date: '2025-12-18',
        total: 123.45,
        items: [
          { description: 'Electrical wire', amount: 50.00 },
          { description: 'Outlets', amount: 73.45 },
        ],
        tax: 0.00,
        paymentMethod: 'credit card',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await extractReceiptData('/path/to/receipt.jpg');

      expect(result.merchant).toBe('Home Depot');
      expect(result.total).toBe(123.45);
      expect(result.items).toHaveLength(2);
    });

    it('should handle image URL', async () => {
      const mockResponse = JSON.stringify({
        merchant: 'Test Store',
        date: '2025-12-18',
        total: 100.00,
        items: [],
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      await extractReceiptData('/path/to/receipt.jpg', 'https://example.com/receipt.jpg');

      expect(executeAgentTask).toHaveBeenCalled();
    });

    it('should handle extraction errors', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('OCR failed'));

      await expect(extractReceiptData('/path/to/receipt.jpg')).rejects.toThrow();
    });
  });

  describe('categorizeReceipt', () => {
    it('should categorize receipt correctly', async () => {
      const mockResponse = JSON.stringify({
        category: 'Materials',
        accountCode: 'COGS',
        taxDeductible: true,
        notes: 'Business materials purchase',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeReceipt({
        merchant: 'Home Depot',
        total: 123.45,
        items: [{ description: 'Wire', amount: 123.45 }],
      });

      expect(result.category).toBe('Materials');
      expect(result.accountCode).toBe('COGS');
      expect(result.taxDeductible).toBe(true);
    });

    it('should handle personal expenses', async () => {
      const mockResponse = JSON.stringify({
        category: 'Personal',
        accountCode: 'OTHER',
        taxDeductible: false,
        notes: 'Personal expense',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeReceipt({
        merchant: 'Restaurant',
        total: 50.00,
        items: [],
      });

      expect(result.taxDeductible).toBe(false);
    });
  });
});

