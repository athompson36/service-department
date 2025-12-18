/**
 * Calendar Service Unit Tests
 */

import {
  getCalendarEvents,
  getCalendarDay,
  getCalendarWeek,
  getCalendarMonth,
} from '../../services/calendarService';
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

describe('CalendarService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getCalendarEvents', () => {
    it('should get events for date range', async () => {
      const startDate = new Date('2025-12-20T00:00:00Z');
      const endDate = new Date('2025-12-27T23:59:59Z');
      const mockJobs = [
        createMockJob({
          id: 'job-1',
          scheduledFor: new Date('2025-12-21T10:00:00Z'),
          status: 'scheduled',
        }),
      ];

      (prisma.job.findMany as jest.Mock).mockResolvedValue(mockJobs);

      const events = await getCalendarEvents(startDate, endDate);

      expect(events).toBeInstanceOf(Array);
      expect(prisma.job.findMany).toHaveBeenCalled();
    });

    it('should filter events by status', async () => {
      const startDate = new Date('2025-12-20T00:00:00Z');
      const endDate = new Date('2025-12-27T23:59:59Z');

      (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

      await getCalendarEvents(startDate, endDate, {
        status: ['scheduled', 'working'],
      });

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: expect.objectContaining({
              in: ['scheduled', 'working'],
            }),
          }),
        })
      );
    });

    it('should exclude cancelled events by default', async () => {
      const startDate = new Date('2025-12-20T00:00:00Z');
      const endDate = new Date('2025-12-27T23:59:59Z');

      (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

      await getCalendarEvents(startDate, endDate);

      expect(prisma.job.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: expect.objectContaining({
              not: 'cancelled',
            }),
          }),
        })
      );
    });
  });

  describe('getCalendarDay', () => {
    it('should get events for a specific day', async () => {
      const date = new Date('2025-12-20T00:00:00Z');
      const mockJobs = [
        createMockJob({
          scheduledFor: date,
          status: 'scheduled',
        }),
      ];

      (prisma.job.findMany as jest.Mock).mockResolvedValue(mockJobs);

      const day = await getCalendarDay(date);

      expect(day).toHaveProperty('date');
      expect(day).toHaveProperty('events');
      expect(day.events).toBeInstanceOf(Array);
    });
  });

  describe('getCalendarWeek', () => {
    it('should get events for a week', async () => {
      const weekStart = new Date('2025-12-20T00:00:00Z');
      (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

      const week = await getCalendarWeek(weekStart);

      expect(week).toHaveProperty('startDate');
      expect(week).toHaveProperty('days');
      expect(week.days).toBeInstanceOf(Array);
      expect(week.days.length).toBe(7);
    });
  });

  describe('getCalendarMonth', () => {
    it('should get events for a month', async () => {
      const year = 2025;
      const month = 11; // December (0-indexed)
      (prisma.job.findMany as jest.Mock).mockResolvedValue([]);

      const monthView = await getCalendarMonth(year, month);

      expect(monthView).toHaveProperty('year', year);
      expect(monthView).toHaveProperty('month', month);
      expect(monthView).toHaveProperty('weeks');
      expect(monthView.weeks).toBeInstanceOf(Array);
    });

    it('should handle invalid month values', async () => {
      const year = 2025;
      const month = 12; // Invalid (should be 0-11)

      await expect(getCalendarMonth(year, month)).rejects.toThrow();
    });
  });
});

