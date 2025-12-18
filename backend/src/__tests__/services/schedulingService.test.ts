/**
 * Scheduling Service Unit Tests
 */

import {
  checkSchedulingConflicts,
} from '../../services/schedulingService';
import prisma from '../../lib/prisma';
import { createMockJob } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    job: {
      findMany: jest.fn(),
    },
  },
}));

describe('SchedulingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkSchedulingConflicts', () => {
    it('should return no conflicts when no jobs scheduled', async () => {
      (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120);

      expect(result.hasConflict).toBe(false);
      expect(result.conflicts).toEqual([]);
    });

    it('should detect overlapping conflicts', async () => {
      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const conflictingJob = createMockJob({
        id: 'job-2',
        jobNumber: '25-001',
        scheduledFor: new Date('2025-12-20T10:30:00Z'),
        scheduledDuration: 120,
        status: 'scheduled',
      });

      (prisma.job.findMany as jest.Mock).mockResolvedValue([conflictingJob]);

      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120);

      expect(result.hasConflict).toBe(true);
      expect(result.conflicts.length).toBeGreaterThan(0);
      expect(result.conflicts[0].conflictType).toBe('overlap');
    });

    it('should detect jobs that are too close', async () => {
      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const closeJob = createMockJob({
        id: 'job-2',
        jobNumber: '25-002',
        scheduledFor: new Date('2025-12-20T09:35:00Z'), // 25 minutes before (within 30min buffer)
        scheduledDuration: 60,
        status: 'scheduled',
      });

      (prisma.job.findMany as jest.Mock).mockResolvedValue([closeJob]);

      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120, 30);

      expect(result.hasConflict).toBe(true);
      expect(result.conflicts.some(c => c.conflictType === 'too_close')).toBe(true);
    });

    it('should exclude current job from conflict check', async () => {
      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const sameJob = createMockJob({
        id: 'job-1', // Same ID
        jobNumber: '25-001',
        scheduledFor: new Date('2025-12-20T10:00:00Z'),
        status: 'scheduled',
      });

      (prisma.job.findMany as jest.Mock).mockResolvedValue([sameJob]);

      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120);

      // Should not conflict with itself
      expect(result.hasConflict).toBe(false);
    });

    it('should only check scheduled and working jobs', async () => {
      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const completedJob = createMockJob({
        id: 'job-2',
        scheduledFor: new Date('2025-12-20T10:00:00Z'),
        status: 'complete', // Not in conflict check
      });

      (prisma.job.findMany as jest.Mock).mockResolvedValue([completedJob]);

      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120);

      expect(result.hasConflict).toBe(false);
    });

    it('should handle jobs without scheduledFor date', async () => {
      const scheduledFor = new Date('2025-12-20T10:00:00Z');
      const jobWithoutDate = createMockJob({
        id: 'job-2',
        scheduledFor: null,
        status: 'scheduled',
      });

      (prisma.job.findMany as jest.Mock).mockResolvedValue([jobWithoutDate]);

      const result = await checkSchedulingConflicts('job-1', scheduledFor, 120);

      expect(result.hasConflict).toBe(false);
    });
  });
});

