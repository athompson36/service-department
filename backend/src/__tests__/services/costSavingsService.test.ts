/**
 * Cost Savings Service Unit Tests
 */

import {
  calculateMonthlySavings,
  getMonthlySavingsSummary,
  saveCostSavings,
} from '../../services/costSavingsService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    costSavings: {
      findMany: jest.fn(),
      create: jest.fn(),
      aggregate: jest.fn(),
    },
  },
}));

describe('CostSavingsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateMonthlySavings', () => {
    it('should calculate total monthly savings', async () => {
      const mockSavings = [
        { amount: 100.00 },
        { amount: 200.00 },
        { amount: 150.00 },
      ];

      (prisma.costSavings.findMany as jest.Mock).mockResolvedValue(mockSavings);

      const total = await calculateMonthlySavings();

      expect(total).toBe(450.00);
    });

    it('should return 0 when no savings records', async () => {
      (prisma.costSavings.findMany as jest.Mock).mockResolvedValue([]);

      const total = await calculateMonthlySavings();

      expect(total).toBe(0);
    });
  });

  describe('getMonthlySavingsSummary', () => {
    it('should get monthly savings summary', async () => {
      const mockSavings = [
        { category: 'Time Saved', amount: 500.00 },
        { category: 'Materials', amount: 300.00 },
      ];

      (prisma.costSavings.findMany as jest.Mock).mockResolvedValue(mockSavings);
      (prisma.costSavings.aggregate as jest.Mock).mockResolvedValue({
        _sum: { amount: 800.00 },
      });

      const summary = await getMonthlySavingsSummary();

      expect(summary).toHaveProperty('total');
      expect(summary).toHaveProperty('byCategory');
      expect(summary.total).toBe(800.00);
    });
  });

  describe('saveCostSavings', () => {
    it('should save cost savings record', async () => {
      const savingsData = {
        category: 'Time Saved',
        description: 'Automated scheduling',
        amount: 500.00,
        month: '2025-12',
      };

      const mockSaved = {
        id: 'savings-1',
        ...savingsData,
        createdAt: new Date(),
      };

      (prisma.costSavings.create as jest.Mock).mockResolvedValue(mockSaved);

      const result = await saveCostSavings(savingsData);

      expect(result).toHaveProperty('id');
      expect(result.category).toBe('Time Saved');
      expect(prisma.costSavings.create).toHaveBeenCalledWith({
        data: savingsData,
      });
    });
  });
});

