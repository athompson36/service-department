/**
 * Database Query Service Unit Tests
 */

import { DatabaseQueryService } from '../../services/databaseQueryService';
import prisma from '../../lib/prisma';
import { createMockPart, createMockJob, createMockCustomer, createMockUser } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    part: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    job: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    customer: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

describe('DatabaseQueryService', () => {
  let service: DatabaseQueryService;

  beforeEach(() => {
    service = new DatabaseQueryService();
    jest.clearAllMocks();
  });

  describe('queryParts', () => {
    it('should query parts without filters', async () => {
      const mockParts = [createMockPart(), createMockPart()];
      (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);
      (prisma.part.count as jest.Mock).mockResolvedValue(2);

      const result = await service.queryParts();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockParts);
      expect(result.count).toBe(2);
    });

    it('should filter parts by search term', async () => {
      const mockParts = [createMockPart({ name: 'Wire' })];
      (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);
      (prisma.part.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryParts({ search: 'wire' });

      expect(result.success).toBe(true);
      expect(prisma.part.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.any(Array),
          }),
        })
      );
    });

    it('should filter parts by category', async () => {
      const mockParts = [createMockPart({ category: 'Electrical' })];
      (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);
      (prisma.part.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryParts({ category: 'Electrical' });

      expect(result.success).toBe(true);
      expect(prisma.part.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: 'Electrical',
          }),
        })
      );
    });

    it('should filter parts by isCommon flag', async () => {
      const mockParts = [createMockPart({ isCommon: true })];
      (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);
      (prisma.part.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryParts({ isCommon: true });

      expect(result.success).toBe(true);
      expect(prisma.part.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isCommon: true,
          }),
        })
      );
    });

    it('should limit results', async () => {
      const mockParts = [createMockPart()];
      (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);
      (prisma.part.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryParts({ limit: 10 });

      expect(result.success).toBe(true);
      expect(prisma.part.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
        })
      );
    });

    it('should handle errors gracefully', async () => {
      (prisma.part.findMany as jest.Mock).mockRejectedValue(new Error('Database error'));

      const result = await service.queryParts();

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('getPartsCount', () => {
    it('should return parts count', async () => {
      (prisma.part.count as jest.Mock).mockResolvedValue(42);

      const result = await service.getPartsCount();

      expect(result.success).toBe(true);
      expect(result.count).toBe(42);
    });

    it('should handle errors gracefully', async () => {
      (prisma.part.count as jest.Mock).mockRejectedValue(new Error('Database error'));

      const result = await service.getPartsCount();

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('queryJobs', () => {
    it('should query jobs without filters', async () => {
      const mockJobs = [createMockJob(), createMockJob()];
      (prisma.job.findMany as jest.Mock).mockResolvedValue(mockJobs);
      (prisma.job.count as jest.Mock).mockResolvedValue(2);

      const result = await service.queryJobs();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockJobs);
      expect(result.count).toBe(2);
    });

    it('should filter jobs by status', async () => {
      const mockJobs = [createMockJob({ status: 'scheduled' })];
      (prisma.job.findMany as jest.Mock).mockResolvedValue(mockJobs);
      (prisma.job.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryJobs({ status: 'scheduled' });

      expect(result.success).toBe(true);
      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'scheduled',
          }),
        })
      );
    });

    it('should filter jobs by customerId', async () => {
      const mockJobs = [createMockJob({ customerId: 'customer-123' })];
      (prisma.job.findMany as jest.Mock).mockResolvedValue(mockJobs);
      (prisma.job.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryJobs({ customerId: 'customer-123' });

      expect(result.success).toBe(true);
      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'customer-123',
          }),
        })
      );
    });
  });

  describe('queryCustomers', () => {
    it('should query customers without filters', async () => {
      const mockCustomers = [createMockCustomer(), createMockCustomer()];
      (prisma.customer.findMany as jest.Mock).mockResolvedValue(mockCustomers);
      (prisma.customer.count as jest.Mock).mockResolvedValue(2);

      const result = await service.queryCustomers();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockCustomers);
      expect(result.count).toBe(2);
    });

    it('should filter customers by search term', async () => {
      const mockCustomers = [createMockCustomer({ name: 'Test Customer' })];
      (prisma.customer.findMany as jest.Mock).mockResolvedValue(mockCustomers);
      (prisma.customer.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryCustomers({ search: 'test' });

      expect(result.success).toBe(true);
      expect(prisma.customer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.any(Array),
          }),
        })
      );
    });
  });

  describe('queryEmployees', () => {
    it('should query employees without filters', async () => {
      const mockEmployees = [createMockUser(), createMockUser()];
      (prisma.user.findMany as jest.Mock).mockResolvedValue(mockEmployees);
      (prisma.user.count as jest.Mock).mockResolvedValue(2);

      const result = await service.queryEmployees();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockEmployees);
      expect(result.count).toBe(2);
    });

    it('should filter employees by isActive', async () => {
      const mockEmployees = [createMockUser({ isActive: true })];
      (prisma.user.findMany as jest.Mock).mockResolvedValue(mockEmployees);
      (prisma.user.count as jest.Mock).mockResolvedValue(1);

      const result = await service.queryEmployees({ isActive: true });

      expect(result.success).toBe(true);
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
          }),
        })
      );
    });
  });
});

