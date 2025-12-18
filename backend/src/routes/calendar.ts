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

export const calendarRouter = Router();

/**
 * GET /api/calendar/events
 * Get calendar events for a date range
 */
calendarRouter.get('/events', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, status, includeCancelled } = req.query;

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

    const statusArray = status 
      ? (Array.isArray(status) ? status : [status]) as string[]
      : undefined;

    const events = await getCalendarEvents(start, end, {
      status: statusArray,
      includeCancelled: includeCancelled === 'true',
    });

    res.json({
      data: events,
      summary: {
        count: events.length,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error fetching calendar events:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch calendar events',
      },
    });
  }
});

/**
 * GET /api/calendar/day
 * Get calendar view for a specific day
 */
calendarRouter.get('/day', async (req: Request, res: Response) => {
  try {
    const { date } = req.query;

    const targetDate = date ? new Date(date as string) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const day = await getCalendarDay(targetDate);

    res.json({
      data: day,
    });
  } catch (error: any) {
    console.error('Error fetching calendar day:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch calendar day',
      },
    });
  }
});

/**
 * GET /api/calendar/week
 * Get calendar view for a week
 */
calendarRouter.get('/week', async (req: Request, res: Response) => {
  try {
    const { startDate } = req.query;

    const weekStart = startDate ? new Date(startDate as string) : new Date();
    weekStart.setHours(0, 0, 0, 0);

    const week = await getCalendarWeek(weekStart);

    res.json({
      data: week,
    });
  } catch (error: any) {
    console.error('Error fetching calendar week:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch calendar week',
      },
    });
  }
});

/**
 * GET /api/calendar/month
 * Get calendar view for a month
 */
calendarRouter.get('/month', async (req: Request, res: Response) => {
  try {
    const { year, month } = req.query;

    const targetYear = year ? parseInt(year as string) : new Date().getFullYear();
    const targetMonth = month ? parseInt(month as string) : new Date().getMonth();

    if (targetMonth < 0 || targetMonth > 11) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Month must be between 0 and 11',
        },
      });
    }

    const monthView = await getCalendarMonth(targetYear, targetMonth);

    res.json({
      data: monthView,
    });
  } catch (error: any) {
    console.error('Error fetching calendar month:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to fetch calendar month',
      },
    });
  }
});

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









