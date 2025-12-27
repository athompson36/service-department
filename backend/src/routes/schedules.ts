/**
 * Schedules API Routes
 * CRUD operations for Schedule entity
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateApiKey } from '../middleware/auth';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import prisma from '../lib/prisma';
import { NotFoundError, ValidationError } from '../utils/errors';

const schedulesRouter = Router();
const routeLogger = logger.withContext('SchedulesRoutes');

// Apply authentication to all routes
schedulesRouter.use(authenticateApiKey);

/**
 * GET /api/scheduling
 * Get all schedules (with optional date filtering)
 */
schedulesRouter.get(
  '/',
  [
    query('date').optional().isISO8601().toDate(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('jobId').optional().isString(),
    query('userId').optional().isString(),
    query('status').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { date, startDate, endDate, jobId, userId, status } = (req as any).query;

    const where: any = {};
    
    if (jobId) {
      where.jobId = jobId as string;
    }
    
    if (userId) {
      where.userId = userId as string;
    }
    
    if (status) {
      where.status = status as string;
    }
    
    // Date filtering
    if (date) {
      const dateObj = new Date(date as string);
      const startOfDay = new Date(dateObj.setHours(0, 0, 0, 0));
      const endOfDay = new Date(dateObj.setHours(23, 59, 59, 999));
      where.scheduledTime = {
        gte: startOfDay,
        lte: endOfDay,
      };
    } else if (startDate || endDate) {
      where.scheduledTime = {};
      if (startDate) {
        where.scheduledTime.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.scheduledTime.lte = new Date(endDate as string);
      }
    }

    const schedules = await prisma.schedule.findMany({
      where,
      include: {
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
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { scheduledTime: 'asc' },
    });

    // Transform to match frontend expectations
    const transformedSchedules = schedules.map((schedule) => ({
      id: schedule.id,
      job_title: schedule.job?.jobNumber || null,
      employee_name: schedule.user?.name || null,
      scheduled_time: schedule.scheduledTime.toISOString(),
      status: schedule.status,
      jobId: schedule.jobId,
      userId: schedule.userId,
      notes: schedule.notes,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    }));

    routeLogger.info(`Fetched ${schedules.length} schedules`);
    return res.json({
      data: transformedSchedules,
      meta: {
        count: schedules.length,
      },
    });
  })
);

/**
 * GET /api/scheduling/:id
 * Get a specific schedule
 */
schedulesRouter.get(
  '/:id',
  [
    param('id').isString().notEmpty(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;

    const schedule = await prisma.schedule.findUnique({
      where: { id },
      include: {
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
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!schedule) {
      throw new NotFoundError('Schedule', id);
    }

    // Transform to match frontend expectations
    const transformedSchedule = {
      id: schedule.id,
      job_title: schedule.job?.jobNumber || null,
      employee_name: schedule.user?.name || null,
      scheduled_time: schedule.scheduledTime.toISOString(),
      status: schedule.status,
      jobId: schedule.jobId,
      userId: schedule.userId,
      notes: schedule.notes,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    };

    return res.json({
      data: transformedSchedule,
    });
  })
);

/**
 * POST /api/scheduling
 * Create a new schedule
 */
schedulesRouter.post(
  '/',
  [
    body('jobId').optional().isString(),
    body('userId').isString().notEmpty(),
    body('scheduledTime').isISO8601().toDate(),
    body('status').optional().isString(),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId, userId, scheduledTime, status, notes } = (req as any).body;

    // Verify user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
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

    // Validate status if provided
    const validStatuses = ['scheduled', 'completed', 'cancelled', 'in_progress'];
    const finalStatus = status && validStatuses.includes(status) ? status : 'scheduled';

    const schedule = await prisma.schedule.create({
      data: {
        jobId: jobId || null,
        userId,
        scheduledTime: new Date(scheduledTime),
        status: finalStatus,
        notes: notes || null,
      },
      include: {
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
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Transform to match frontend expectations
    const transformedSchedule = {
      id: schedule.id,
      job_title: schedule.job?.jobNumber || null,
      employee_name: schedule.user?.name || null,
      scheduled_time: schedule.scheduledTime.toISOString(),
      status: schedule.status,
      jobId: schedule.jobId,
      userId: schedule.userId,
      notes: schedule.notes,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    };

    routeLogger.info('Schedule created', { scheduleId: schedule.id });
    return res.status(201).json({
      data: transformedSchedule,
      message: 'Schedule created successfully',
    });
  })
);

/**
 * PUT /api/scheduling/:id
 * Update a schedule
 */
schedulesRouter.put(
  '/:id',
  [
    param('id').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('userId').optional().isString(),
    body('scheduledTime').optional().isISO8601().toDate(),
    body('status').optional().isString(),
    body('notes').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;
    const { jobId, userId, scheduledTime, status, notes } = (req as any).body;

    // Get existing schedule
    const existingSchedule = await prisma.schedule.findUnique({
      where: { id },
    });

    if (!existingSchedule) {
      throw new NotFoundError('Schedule', id);
    }

    // Verify user exists if provided
    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });

      if (!user) {
        throw new NotFoundError('User', userId);
      }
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

    // Validate status if provided
    let finalStatus = existingSchedule.status;
    if (status) {
      const validStatuses = ['scheduled', 'completed', 'cancelled', 'in_progress'];
      if (validStatuses.includes(status)) {
        finalStatus = status;
      } else {
        throw new ValidationError(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      }
    }

    const updateData: any = {};
    if (jobId !== undefined) updateData.jobId = jobId || null;
    if (userId !== undefined) updateData.userId = userId;
    if (scheduledTime !== undefined) updateData.scheduledTime = new Date(scheduledTime);
    if (status !== undefined) updateData.status = finalStatus;
    if (notes !== undefined) updateData.notes = notes || null;

    const schedule = await prisma.schedule.update({
      where: { id },
      data: updateData,
      include: {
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
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Transform to match frontend expectations
    const transformedSchedule = {
      id: schedule.id,
      job_title: schedule.job?.jobNumber || null,
      employee_name: schedule.user?.name || null,
      scheduled_time: schedule.scheduledTime.toISOString(),
      status: schedule.status,
      jobId: schedule.jobId,
      userId: schedule.userId,
      notes: schedule.notes,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    };

    routeLogger.info('Schedule updated', { scheduleId: id });
    return res.json({
      data: transformedSchedule,
      message: 'Schedule updated successfully',
    });
  })
);

/**
 * DELETE /api/scheduling/:id
 * Delete a schedule
 */
schedulesRouter.delete(
  '/:id',
  [
    param('id').isString().notEmpty(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = (req as any).params;

    // Get existing schedule
    const existingSchedule = await prisma.schedule.findUnique({
      where: { id },
    });

    if (!existingSchedule) {
      throw new NotFoundError('Schedule', id);
    }

    await prisma.schedule.delete({
      where: { id },
    });

    routeLogger.info('Schedule deleted', { scheduleId: id });
    return res.json({
      message: 'Schedule deleted successfully',
    });
  })
);

export { schedulesRouter };

