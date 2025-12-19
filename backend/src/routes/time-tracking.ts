/**
 * Time Tracking API Routes
 * Handles enhanced time tracking with reporting and approval
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getTimeEntries,
  getTimeSummary,
  approveTimeEntries,
  editTimeEntry,
  getAllEmployeesTimeSummaries,
} from '../services/timeTrackingService';

const timeTrackingRouter = Router();
const routeLogger = logger.withContext('TimeTrackingRoutes');

// Apply authentication to all routes
timeTrackingRouter.use(requireAuth);

/**
 * GET /api/time-tracking/:userId/entries
 * Get time entries for a user
 */
timeTrackingRouter.get(
  '/:userId/entries',
  [
    param('userId').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('jobId').optional().isString(),
    query('isApproved').optional().isBoolean(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { userId } = req.params;
    const { startDate, endDate, jobId, isApproved, limit } = req.query;

    // Check if user has permission (admin or own user ID)
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this user\'s time entries',
        },
      });
    }

    const entries = await getTimeEntries(userId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      jobId: jobId as string | undefined,
      isApproved: isApproved === 'true' ? true : isApproved === 'false' ? false : undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: entries,
      meta: {
        count: entries.length,
      },
    });
  })
);

/**
 * GET /api/time-tracking/:userId/summary
 * Get time summary for a user
 */
timeTrackingRouter.get(
  '/:userId/summary',
  [
    param('userId').isString().notEmpty(),
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { userId } = req.params;
    const { startDate, endDate } = req.query;

    // Check if user has permission (admin or own user ID)
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this user\'s time summary',
        },
      });
    }

    const summary = await getTimeSummary(
      userId,
      startDate as Date,
      endDate as Date
    );

    return res.json({
      data: summary,
    });
  })
);

/**
 * GET /api/time-tracking/summaries
 * Get all employees' time summaries
 */
timeTrackingRouter.get(
  '/summaries',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('employeeIds').optional().isArray(),
    query('employeeIds.*').optional().isString(),
    query('includeApprovedOnly').optional().isBoolean(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, employeeIds, includeApprovedOnly } = req.query;

    const summaries = await getAllEmployeesTimeSummaries(
      startDate as Date,
      endDate as Date,
      {
        employeeIds: employeeIds as string[] | undefined,
        includeApprovedOnly: includeApprovedOnly === 'true',
      }
    );

    return res.json({
      data: summaries,
      meta: {
        count: summaries.length,
      },
    });
  })
);

/**
 * POST /api/time-tracking/approve
 * Approve time entries (bulk)
 */
timeTrackingRouter.post(
  '/approve',
  [
    body('timeCardIds').isArray({ min: 1 }),
    body('timeCardIds.*').isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { timeCardIds } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const result = await approveTimeEntries(timeCardIds, req.user.id);

    routeLogger.info('Time entries approved', {
      userId: req.user.id,
      approved: result.approved,
      errors: result.errors.length,
    });

    return res.json({
      data: result,
      message: `${result.approved} time entries approved`,
    });
  })
);

/**
 * PATCH /api/time-tracking/:timeCardId
 * Edit time entry
 */
timeTrackingRouter.patch(
  '/:timeCardId',
  [
    param('timeCardId').isString().notEmpty(),
    body('clockInAt').optional().isISO8601().toDate(),
    body('clockOutAt').optional().isISO8601().toDate(),
    body('breakMinutes').optional().isInt({ min: 0 }),
    body('notes').optional().isString(),
    body('hourlyRate').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { timeCardId } = req.params;
    const { clockInAt, clockOutAt, breakMinutes, notes, hourlyRate } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const entry = await editTimeEntry(
      timeCardId,
      {
        clockInAt,
        clockOutAt,
        breakMinutes,
        notes,
        hourlyRate,
      },
      req.user.id
    );

    routeLogger.info('Time entry edited', {
      userId: req.user.id,
      timeCardId,
    });

    return res.json({
      data: entry,
      message: 'Time entry updated',
    });
  })
);

export default timeTrackingRouter;

