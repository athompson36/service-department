/**
 * Quote Service Unit Tests
 */

import { calculateQuote, generateQuoteNumber } from '../../services/quoteService';
import prisma from '../../lib/prisma';

// Mock Prisma
jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    quote: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    job: {
      findUnique: jest.fn(),
    },
    jobMaterial: {
      findMany: jest.fn(),
    },
  },
}));

describe('QuoteService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateQuoteNumber', () => {
    it('should generate quote number in correct format', async () => {
      (prisma.quote.findFirst as jest.Mock).mockResolvedValue(null);

      const quoteNumber = await generateQuoteNumber('test-job-id');

      expect(quoteNumber).toMatch(/^Q\d{2}-\d+$/);
      expect(quoteNumber.startsWith('Q')).toBe(true);
    });

    it('should increment sequence number', async () => {
      const currentYear = new Date().getFullYear().toString().slice(-2);
      
      (prisma.quote.findFirst as jest.Mock)
        .mockResolvedValueOnce({ quoteNumber: `Q${currentYear}-001` })
        .mockResolvedValueOnce({ quoteNumber: `Q${currentYear}-002` });

      const quoteNumber1 = await generateQuoteNumber('test-job-id');
      const quoteNumber2 = await generateQuoteNumber('test-job-id');

      expect(quoteNumber1).not.toBe(quoteNumber2);
    });
  });

  describe('calculateQuote', () => {
    it('should calculate quote with materials and markup', async () => {
      const mockJob = {
        id: 'test-job-id',
        materials: [
          {
            quantity: 10,
            unitCost: 5.00,
            part: { name: 'Test Part' },
          },
        ],
      };

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
      (prisma.jobMaterial.findMany as jest.Mock).mockResolvedValue([
        {
          quantity: 10,
          unitCost: 5.00,
          part: { name: 'Test Part' },
        },
      ]);

      const calculation = await calculateQuote('test-job-id', {
        materialMarkupPercent: 30,
      });

      expect(calculation.subtotal).toBeGreaterThan(0);
      expect(calculation.lineItems.length).toBeGreaterThan(0);
    });

    it('should apply minimum charge if subtotal is below minimum', async () => {
      const mockJob = {
        id: 'test-job-id',
        materials: [],
      };

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
      (prisma.jobMaterial.findMany as jest.Mock).mockResolvedValue([]);

      const calculation = await calculateQuote('test-job-id', {
        minimumCharge: 100,
        materialMarkupPercent: 30,
      });

      expect(calculation.total).toBeGreaterThanOrEqual(100);
    });
  });
});

