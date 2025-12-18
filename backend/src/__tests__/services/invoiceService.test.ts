/**
 * Invoice Service Unit Tests
 */

import { calculateInvoice, generateInvoiceNumber } from '../../services/invoiceService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    invoice: {
      findFirst: jest.fn(),
    },
    job: {
      findUnique: jest.fn(),
    },
    jobMaterial: {
      findMany: jest.fn(),
    },
  },
}));

describe('InvoiceService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateInvoiceNumber', () => {
    it('should generate invoice number in correct format', async () => {
      (prisma.invoice.findFirst as jest.Mock).mockResolvedValue(null);

      const invoiceNumber = await generateInvoiceNumber('test-job-id');

      expect(invoiceNumber).toMatch(/^INV\d{2}-\d+$/);
      expect(invoiceNumber.startsWith('INV')).toBe(true);
    });
  });

  describe('calculateInvoice', () => {
    it('should calculate invoice from job materials', async () => {
      const mockJob = {
        id: 'test-job-id',
        materials: [],
      };

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
      (prisma.jobMaterial.findMany as jest.Mock).mockResolvedValue([
        {
          quantity: 5,
          unitCost: 10.00,
          unitPrice: 15.00,
          part: { name: 'Test Part' },
        },
      ]);

      const calculation = await calculateInvoice('test-job-id');

      expect(calculation.subtotal).toBeGreaterThan(0);
      expect(calculation.lineItems.length).toBeGreaterThan(0);
    });
  });
});










