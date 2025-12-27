/**
 * Time Cards API Routes
 * Direct CRUD operations for time cards
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateApiKey } from '../middleware/auth';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import prisma from '../lib/prisma';
import { NotFoundError } from '../utils/errors';

const timeCardsRouter = Router();
const routeLogger = logger.withContext('TimeCardsRoutes');

// Apply authentication to all routes
timeCardsRouter.use(authenticateApiKey);

/**
 * GET /api/time-cards
 * Get all time cards (with optional date filtering)
 */
timeCardsRouter.get(
  '/',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('employeeId').optional().isString(),
    query('jobId').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, employeeId, jobId } = (req as any).query;

    const where: any = {};
    
    if (employeeId) {
      where.userId = employeeId as string;
    }
    
    if (jobId) {
      where.jobId = jobId as string;
    }
    
    if (startDate || endDate) {
      where.clockInAt = {};
      if (startDate) {
        where.clockInAt.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.clockInAt.lte = new Date(endDate as string);
      }
    }

    const timeCards = await prisma.timeCard.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: { clockInAt: 'desc' },
    });

    routeLogger.info(`Fetched ${timeCards.length} time cards`);
    return res.json({
      data: timeCards,
      meta: {
        count: timeCards.length,
      },
    });
  })
);

/**
 * POST /api/time-cards
 * Create a new time card
 */
timeCardsRouter.post(
  '/',
  [
    body('userId').isString().notEmpty(),
    body('clockInAt').isISO8601().toDate(),
    body('clockOutAt').optional().isISO8601().toDate(),
    body('jobId').optional().isString(),
    body('breakMinutes').optional().isInt({ min: 0 }),
    body('hourlyRate').optional().isFloat({ min: 0 }),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { userId, clockInAt, clockOutAt, jobId, breakMinutes, hourlyRate, notes } = (req as any).body;

    // Check if user has permission (admin or creating for themselves)
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only create time cards for yourself',
        },
      });
    }

    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, hourlyRate: true },
    });

    if (!user) {
      throw new NotFoundError('User', userId);
    }

    // Verify job exists if provided
    if (jobId) {
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: { id: true },
      });

      if (!job) {
        throw new NotFoundError('Job', jobId);
      }
    }

    // Calculate total minutes if clockOutAt is provided
    let totalMinutes: number | null = null;
    if (clockOutAt) {
      const clockIn = new Date(clockInAt);
      const clockOut = new Date(clockOutAt);
      const breakMins = breakMinutes || 0;
      totalMinutes = Math.floor((clockOut.getTime() - clockIn.getTime()) / (1000 * 60)) - breakMins;
    }

    const timeCard = await prisma.timeCard.create({
      data: {
        userId,
        jobId: jobId || null,
        clockInAt: new Date(clockInAt),
        clockOutAt: clockOutAt ? new Date(clockOutAt) : null,
        breakMinutes: breakMinutes || 0,
        totalMinutes,
        hourlyRate: hourlyRate ? parseFloat(hourlyRate.toString()) : (user.hourlyRate || null),
        notes: notes || null,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    routeLogger.info('Time card created', { timeCardId: timeCard.id, userId });
    return res.status(201).json({
      data: timeCard,
      message: 'Time card created successfully',
    });
  })
);

/**
 * PUT /api/time-cards/:id
 * Update a time card
 */
timeCardsRouter.put(
  '/:id',
  [
    param('id').isString().notEmpty(),
    body('clockInAt').optional().isISO8601().toDate(),
    body('clockOutAt').optional().isISO8601().toDate(),
    body('jobId').optional().isString(),
    body('breakMinutes').optional().isInt({ min: 0 }),
    body('hourlyRate').optional().isFloat({ min: 0 }),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;
    const { clockInAt, clockOutAt, jobId, breakMinutes, hourlyRate, notes } = (req as any).body;

    // Get existing time card
    const existingTimeCard = await prisma.timeCard.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!existingTimeCard) {
      throw new NotFoundError('Time card', id);
    }

    // Check if user has permission (admin or own time card)
    if (req.user?.role !== 'admin' && req.user?.id !== existingTimeCard.userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only update your own time cards',
        },
      });
    }

    // Verify job exists if provided
    if (jobId) {
      const job = await prisma.job.findUnique({
        where: { id: jobId },
        select: { id: true },
      });

      if (!job) {
        throw new NotFoundError('Job', jobId);
      }
    }

    // Calculate total minutes if both clockInAt and clockOutAt are provided
    let totalMinutes = existingTimeCard.totalMinutes;
    const finalClockIn = clockInAt ? new Date(clockInAt) : existingTimeCard.clockInAt;
    const finalClockOut = clockOutAt ? new Date(clockOutAt) : existingTimeCard.clockOutAt;
    
    if (finalClockOut) {
      const breakMins = breakMinutes !== undefined ? breakMinutes : existingTimeCard.breakMinutes;
      totalMinutes = Math.floor((finalClockOut.getTime() - finalClockIn.getTime()) / (1000 * 60)) - breakMins;
    }

    const updateData: any = {};
    if (clockInAt !== undefined) updateData.clockInAt = new Date(clockInAt);
    if (clockOutAt !== undefined) updateData.clockOutAt = clockOutAt ? new Date(clockOutAt) : null;
    if (jobId !== undefined) updateData.jobId = jobId || null;
    if (breakMinutes !== undefined) updateData.breakMinutes = breakMinutes;
    if (hourlyRate !== undefined) updateData.hourlyRate = hourlyRate ? parseFloat(hourlyRate.toString()) : null;
    if (notes !== undefined) updateData.notes = notes || null;
    if (totalMinutes !== undefined) updateData.totalMinutes = totalMinutes;

    const timeCard = await prisma.timeCard.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        job: {
          select: {
            id: true,
            jobNumber: true,
            customer: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    routeLogger.info('Time card updated', { timeCardId: id });
    return res.json({
      data: timeCard,
      message: 'Time card updated successfully',
    });
  })
);

/**
 * DELETE /api/time-cards/:id
 * Delete a time card
 */
timeCardsRouter.delete(
  '/:id',
  [
    param('id').isString().notEmpty(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;

    // Get existing time card
    const existingTimeCard = await prisma.timeCard.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        isApproved: true,
      },
    });

    if (!existingTimeCard) {
      throw new NotFoundError('Time card', id);
    }

    // Check if user has permission (admin only for deletion, or own unapproved time card)
    if (req.user?.role !== 'admin') {
      if (req.user?.id !== existingTimeCard.userId) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You can only delete your own time cards',
          },
        });
      }
      
      if (existingTimeCard.isApproved) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'Cannot delete approved time cards',
          },
        });
      }
    }

    await prisma.timeCard.delete({
      where: { id },
    });

    routeLogger.info('Time card deleted', { timeCardId: id });
    return res.json({
      message: 'Time card deleted successfully',
    });
  })
);

export { timeCardsRouter };

