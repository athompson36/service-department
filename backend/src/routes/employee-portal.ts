/**
 * Employee Portal API Routes
 * Employee-facing endpoints for viewing schedules, time cards, performance, etc.
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getEmployeeDashboard,
  getEmployeeTimeCards,
  getEmployeeSchedule,
  getEmployeePerformance,
  getEmployeeJobs,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/employeePortalService';

const portalRouter = Router();
const routeLogger = logger.withContext('EmployeePortalRoutes');

// Apply authentication to all routes
portalRouter.use(requireAuth);

/**
 * GET /api/employee-portal/dashboard
 * Get employee portal dashboard
 */
portalRouter.get(
  '/dashboard',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const dashboard = await getEmployeeDashboard(req.user.id);

    routeLogger.info('Employee dashboard retrieved', {
      userId: req.user.id,
    });

    return res.json({
      data: dashboard,
    });
  })
);

/**
 * GET /api/employee-portal/time-cards
 * Get employee's time cards
 */
portalRouter.get(
  '/time-cards',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const { startDate, endDate, limit } = req.query;

    const timeCards = await getEmployeeTimeCards(req.user.id, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: timeCards,
      meta: {
        count: timeCards.length,
      },
    });
  })
);

/**
 * GET /api/employee-portal/schedule
 * Get employee's schedule
 */
portalRouter.get(
  '/schedule',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const { startDate, endDate } = req.query;

    const schedule = await getEmployeeSchedule(
      req.user.id,
      startDate as Date,
      endDate as Date
    );

    return res.json({
      data: schedule,
      meta: {
        count: schedule.length,
      },
    });
  })
);

/**
 * GET /api/employee-portal/performance
 * Get employee's performance summary
 */
portalRouter.get(
  '/performance',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const { startDate, endDate } = req.query;

    const performance = await getEmployeePerformance(
      req.user.id,
      startDate as Date,
      endDate as Date
    );

    if (!performance) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Performance data not found',
        },
      });
    }

    return res.json({
      data: performance,
    });
  })
);

/**
 * GET /api/employee-portal/jobs
 * Get employee's assigned jobs
 */
portalRouter.get(
  '/jobs',
  [
    query('status').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const { status, startDate, endDate, limit } = req.query;

    const jobs = await getEmployeeJobs(req.user.id, {
      status: status as string | undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: jobs,
      meta: {
        count: jobs.length,
      },
    });
  })
);

/**
 * PATCH /api/employee-portal/notifications/:notificationId/read
 * Mark notification as read
 */
portalRouter.patch(
  '/notifications/:notificationId/read',
  [param('notificationId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    const { notificationId } = req.params;

    await markNotificationAsRead(req.user.id, notificationId);

    return res.json({
      message: 'Notification marked as read',
    });
  })
);

/**
 * PATCH /api/employee-portal/notifications/read-all
 * Mark all notifications as read
 */
portalRouter.patch(
  '/notifications/read-all',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    await markAllNotificationsAsRead(req.user.id);

    return res.json({
      message: 'All notifications marked as read',
    });
  })
);

export default portalRouter;

