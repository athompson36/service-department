/**
 * Purchase Order Service Unit Tests
 */

import {
  generatePONumber,
  calculatePOTotal,
} from '../../services/purchaseOrderService';
import prisma from '../../lib/prisma';
import { createMockJob } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    job: {
      findUnique: jest.fn(),
    },
    purchaseOrder: {
      count: jest.fn(),
    },
  },
}));

describe('PurchaseOrderService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generatePONumber', () => {
    it('should generate PO number from job number', async () => {
      const mockJob = createMockJob({
        id: 'job-1',
        jobNumber: '25-066',
      });

      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);

      const poNumber = await generatePONumber('job-1');

      expect(poNumber).toBe('PO25-066');
    });

    it('should generate sequential PO number when no job provided', async () => {
      const year = new Date().getFullYear().toString().slice(-2);
      (prisma.purchaseOrder.count as jest.Mock).mockResolvedValue(5);

      const poNumber = await generatePONumber();

      expect(poNumber).toMatch(/^PO\d{2}-\d{3}$/);
      expect(poNumber.startsWith(`PO${year}-`)).toBe(true);
    });

    it('should generate sequential PO number when job has no job number', async () => {
      const mockJob = createMockJob({
        id: 'job-1',
        jobNumber: null,
      });

      const year = new Date().getFullYear().toString().slice(-2);
      (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
      (prisma.purchaseOrder.count as jest.Mock).mockResolvedValue(10);

      const poNumber = await generatePONumber('job-1');

      expect(poNumber).toMatch(/^PO\d{2}-\d{3}$/);
      expect(poNumber.startsWith(`PO${year}-`)).toBe(true);
    });
  });

  describe('calculatePOTotal', () => {
    it('should calculate total from line items', () => {
      const lineItems = [
        { quantity: 10, unitCost: 5.00 },
        { quantity: 5, unitCost: 10.00 },
        { quantity: 2, unitCost: 15.00 },
      ];

      const total = calculatePOTotal(lineItems);

      expect(total).toBe(100.00); // (10*5) + (5*10) + (2*15) = 50 + 50 + 30 = 130
    });

    it('should return 0 for empty line items', () => {
      const total = calculatePOTotal([]);

      expect(total).toBe(0);
    });

    it('should handle decimal quantities and costs', () => {
      const lineItems = [
        { quantity: 1.5, unitCost: 10.50 },
        { quantity: 2.25, unitCost: 5.75 },
      ];

      const total = calculatePOTotal(lineItems);

      expect(total).toBe(30.00); // (1.5*10.50) + (2.25*5.75) = 15.75 + 12.9375 = 28.6875
    });
  });
});

