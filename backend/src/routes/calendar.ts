/**
 * Calendar Routes
 * Self-hosted calendar and scheduling system
 * All data from database - no external dependencies
 */

import { Router, Request, Response } from 'express';
import {
  getCalendarEvents,
  getCalendarDay,
  getCalendarWeek,
  getCalendarMonth,
  getAvailableTimeSlots,
  getCalendarStats,
} from '../services/calendarService';
import {
  syncCalendarTwoWay,
  resolveSyncConflicts,
  syncWithTimezone,
} from '../services/calendarSyncService';
import { sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';
import { requireAdmin } from '../middleware/authorization';
import { AuthenticatedRequest } from '../middleware/auth';

export const calendarRouter = Router();
const routeLogger = logger.withContext('CalendarRoute');

/**
 * GET /api/calendar/events
 * Get calendar events for a date range
 */
calendarRouter.get('/events', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate, status, includeCancelled } = req.query;
  
  routeLogger.debug('Fetching calendar events', { startDate, endDate, status });

  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }

  const start = new Date(startDate as string);
  const end = new Date(endDate as string);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid startDate or endDate format');
  }

  if (start > end) {
    throw new ValidationError('startDate must be before endDate');
  }

  const statusArray = status 
    ? (Array.isArray(status) ? status : [status]).map(s => sanitizeString(s as string, 50)) as string[]
    : undefined;

  const events = await getCalendarEvents(start, end, {
    status: statusArray,
    includeCancelled: includeCancelled === 'true',
  });

  routeLogger.info(`Fetched ${events.length} calendar events`);
  res.json({
    data: events,
    summary: {
      count: events.length,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
  });
}));

/**
 * GET /api/calendar/day
 * Get calendar view for a specific day
 */
calendarRouter.get('/day', asyncHandler(async (req: Request, res: Response) => {
  const { date } = req.query;
  
  routeLogger.debug('Fetching calendar day', { date });

  const targetDate = date ? new Date(date as string) : new Date();
  if (isNaN(targetDate.getTime())) {
    throw new ValidationError('Invalid date format');
  }
  targetDate.setHours(0, 0, 0, 0);

  const day = await getCalendarDay(targetDate);

  routeLogger.info('Fetched calendar day');
  res.json({
    data: day,
  });
}));

/**
 * GET /api/calendar/week
 * Get calendar view for a week
 */
calendarRouter.get('/week', asyncHandler(async (req: Request, res: Response) => {
  const { startDate } = req.query;
  
  routeLogger.debug('Fetching calendar week', { startDate });

  const weekStart = startDate ? new Date(startDate as string) : new Date();
  if (isNaN(weekStart.getTime())) {
    throw new ValidationError('Invalid startDate format');
  }
  weekStart.setHours(0, 0, 0, 0);

  const week = await getCalendarWeek(weekStart);

  routeLogger.info('Fetched calendar week');
  res.json({
    data: week,
  });
}));

/**
 * GET /api/calendar/month
 * Get calendar view for a month
 */
calendarRouter.get('/month', asyncHandler(async (req: Request, res: Response) => {
  const { year, month } = req.query;
  
  routeLogger.debug('Fetching calendar month', { year, month });

  const targetYear = year ? parseInt(year as string) : new Date().getFullYear();
  const targetMonth = month ? parseInt(month as string) : new Date().getMonth();

  if (isNaN(targetYear) || targetYear < 1900 || targetYear > 2100) {
    throw new ValidationError('Year must be a valid number between 1900 and 2100');
  }

  if (isNaN(targetMonth) || targetMonth < 0 || targetMonth > 11) {
    throw new ValidationError('Month must be between 0 and 11');
  }

  const monthView = await getCalendarMonth(targetYear, targetMonth);

  routeLogger.info('Fetched calendar month');
  res.json({
    data: monthView,
  });
}));

/**
 * GET /api/calendar/available-slots
 * Get available time slots for a date
 */
calendarRouter.get('/available-slots', async (req: Request, res: Response) => {
  try {
    const { date, duration, bufferMinutes } = req.query;

    if (!date) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'date is required',
        },
      });
    }

    const targetDate = new Date(date as string);
    const jobDuration = duration ? parseInt(duration as string) : 120;
    const buffer = bufferMinutes ? parseInt(bufferMinutes as string) : 30;

    const slots = await getAvailableTimeSlots(targetDate, jobDuration, buffer);

    res.json({
      data: slots,
      summary: {
        date: targetDate.toISOString(),
        totalSlots: slots.length,
        availableSlots: slots.filter(s => s.available).length,
      },
    });
  } catch (error: any) {
    console.error('Error fetching available slots:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch available slots',
      },
    });
  }
});

/**
 * GET /api/calendar/stats
 * Get calendar statistics for a date range
 */
calendarRouter.get('/stats', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'startDate and endDate are required',
        },
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    const stats = await getCalendarStats(start, end);

    res.json({
      data: stats,
    });
  } catch (error: any) {
    console.error('Error fetching calendar stats:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch calendar stats',
      },
    });
  }
});









