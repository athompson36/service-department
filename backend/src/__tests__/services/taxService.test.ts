/**
 * Tax Service Unit Tests
 */

import {
  calculateSalesTax,
  categorizeTaxExpense,
} from '../../services/taxService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');

describe('TaxService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateSalesTax', () => {
    it('should calculate sales tax correctly', async () => {
      const mockResponse = JSON.stringify({
        salesTaxRate: 8.5,
        salesTax: 8.50,
        taxableAmount: 100.00,
        taxExempt: false,
        taxCategory: 'Services',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await calculateSalesTax(100.00, 'CA');

      expect(result.salesTaxRate).toBe(8.5);
      expect(result.salesTax).toBe(8.50);
      expect(result.taxableAmount).toBe(100.00);
      expect(result.taxExempt).toBe(false);
      expect(result.taxCategory).toBe('Services');
    });

    it('should handle tax-exempt transactions', async () => {
      const mockResponse = JSON.stringify({
        salesTaxRate: 0,
        salesTax: 0,
        taxableAmount: 100.00,
        taxExempt: true,
        taxCategory: 'Services',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await calculateSalesTax(100.00, 'CA');

      expect(result.taxExempt).toBe(true);
      expect(result.salesTax).toBe(0);
    });

    it('should default to 0% on error', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await calculateSalesTax(100.00, 'CA');

      expect(result.salesTaxRate).toBe(0);
      expect(result.salesTax).toBe(0);
      expect(result.taxExempt).toBe(false);
    });

    it('should include city in calculation when provided', async () => {
      const mockResponse = JSON.stringify({
        salesTaxRate: 9.25,
        salesTax: 9.25,
        taxableAmount: 100.00,
        taxExempt: false,
        taxCategory: 'Services',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      await calculateSalesTax(100.00, 'CA', 'Los Angeles');

      expect(executeAgentTask).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: expect.arrayContaining([
            expect.objectContaining({
              content: expect.stringContaining('Los Angeles'),
            }),
          ]),
        })
      );
    });
  });

  describe('categorizeTaxExpense', () => {
    it('should categorize expense correctly', async () => {
      const mockResponse = JSON.stringify({
        taxDeductible: true,
        taxCategory: 'Materials',
        notes: 'Standard business expense',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeTaxExpense({
        description: 'Electrical wire',
        amount: 50.00,
        category: 'Materials',
      });

      expect(result.taxDeductible).toBe(true);
      expect(result.taxCategory).toBe('Materials');
      expect(result.notes).toBe('Standard business expense');
    });

    it('should handle non-deductible expenses', async () => {
      const mockResponse = JSON.stringify({
        taxDeductible: false,
        taxCategory: 'Personal',
        notes: 'Personal expense',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await categorizeTaxExpense({
        description: 'Personal lunch',
        amount: 15.00,
        category: 'Meals',
      });

      expect(result.taxDeductible).toBe(false);
    });

    it('should default values on error', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await categorizeTaxExpense({
        description: 'Test expense',
        amount: 100.00,
        category: 'Other',
      });

      expect(result.taxDeductible).toBe(false);
      expect(result.taxCategory).toBeDefined();
    });
  });
});

