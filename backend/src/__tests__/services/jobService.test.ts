/**
 * Job Service Unit Tests
 */

import {
  generateJobNumber,
  isValidStatusTransition,
  getValidNextStatuses,
} from '../../services/jobService';
import prisma from '../../lib/prisma';
import { createMockJob } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    job: {
      findFirst: jest.fn(),
    },
  },
}));

describe('JobService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateJobNumber', () => {
    it('should generate job number in correct format', async () => {
      (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

      const jobNumber = await generateJobNumber();

      expect(jobNumber).toMatch(/^\d{2}-\d{3}$/);
      const year = new Date().getFullYear().toString().slice(-2);
      expect(jobNumber.startsWith(year)).toBe(true);
    });

    it('should increment sequence number', async () => {
      const year = new Date().getFullYear().toString().slice(-2);
      const mockJob = createMockJob({ jobNumber: `${year}-001` });

      (prisma.job.findFirst as jest.Mock).mockResolvedValue(mockJob);

      const jobNumber = await generateJobNumber();

      expect(jobNumber).toBe(`${year}-002`);
    });

    it('should start at 001 if no jobs exist for current year', async () => {
      (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

      const jobNumber = await generateJobNumber();

      expect(jobNumber.endsWith('-001')).toBe(true);
    });

    it('should handle year transition correctly', async () => {
      const lastYear = (new Date().getFullYear() - 1).toString().slice(-2);
      const mockJob = createMockJob({ jobNumber: `${lastYear}-999` });

      (prisma.job.findFirst as jest.Mock).mockResolvedValue(mockJob);

      const jobNumber = await generateJobNumber();
      const currentYear = new Date().getFullYear().toString().slice(-2);

      expect(jobNumber.startsWith(currentYear)).toBe(true);
      expect(jobNumber.endsWith('-001')).toBe(true);
    });
  });

  describe('isValidStatusTransition', () => {
    it('should allow valid transitions', () => {
      expect(isValidStatusTransition('lead', 'estimating')).toBe(true);
      expect(isValidStatusTransition('estimating', 'scheduled')).toBe(true);
      expect(isValidStatusTransition('scheduled', 'working')).toBe(true);
      expect(isValidStatusTransition('working', 'complete')).toBe(true);
      expect(isValidStatusTransition('complete', 'invoiced')).toBe(true);
      expect(isValidStatusTransition('invoiced', 'paid')).toBe(true);
    });

    it('should allow cancellation from appropriate states', () => {
      expect(isValidStatusTransition('lead', 'cancelled')).toBe(true);
      expect(isValidStatusTransition('estimating', 'cancelled')).toBe(true);
      expect(isValidStatusTransition('scheduled', 'cancelled')).toBe(true);
    });

    it('should reject invalid transitions', () => {
      expect(isValidStatusTransition('lead', 'complete')).toBe(false);
      expect(isValidStatusTransition('paid', 'working')).toBe(false);
      expect(isValidStatusTransition('cancelled', 'working')).toBe(false);
      expect(isValidStatusTransition('complete', 'scheduled')).toBe(false);
    });

    it('should reject transitions from terminal states', () => {
      expect(isValidStatusTransition('paid', 'invoiced')).toBe(false);
      expect(isValidStatusTransition('cancelled', 'complete')).toBe(false);
    });

    it('should handle unknown statuses', () => {
      expect(isValidStatusTransition('unknown', 'lead')).toBe(false);
      expect(isValidStatusTransition('lead', 'unknown')).toBe(false);
    });
  });

  describe('getValidNextStatuses', () => {
    it('should return valid next statuses for lead', () => {
      const nextStatuses = getValidNextStatuses('lead');
      expect(nextStatuses).toContain('estimating');
      expect(nextStatuses).toContain('cancelled');
      expect(nextStatuses.length).toBe(2);
    });

    it('should return valid next statuses for estimating', () => {
      const nextStatuses = getValidNextStatuses('estimating');
      expect(nextStatuses).toContain('scheduled');
      expect(nextStatuses).toContain('cancelled');
      expect(nextStatuses.length).toBe(2);
    });

    it('should return empty array for terminal states', () => {
      expect(getValidNextStatuses('paid')).toEqual([]);
      expect(getValidNextStatuses('cancelled')).toEqual([]);
    });

    it('should return empty array for unknown status', () => {
      expect(getValidNextStatuses('unknown')).toEqual([]);
    });
  });
});

