/**
 * Employee Performance API Routes
 * Handles employee performance tracking and metrics
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  calculateEmployeePerformance,
  getAllEmployeesPerformance,
  getTopPerformers,
} from '../services/employeePerformanceService';

const performanceRouter = Router();
const routeLogger = logger.withContext('EmployeePerformanceRoutes');

// Apply authentication to all routes
performanceRouter.use(requireAuth);

/**
 * GET /api/employee-performance/:employeeId
 * Get performance metrics for a specific employee
 */
performanceRouter.get(
  '/:employeeId',
  [
    param('employeeId').isString().notEmpty(),
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query;

    // Check if user has permission (admin or own employee ID)
    if (req.user?.role !== 'admin' && req.user?.id !== employeeId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this employee\'s performance',
        },
      });
    }

    const performance = await calculateEmployeePerformance(
      employeeId,
      startDate as Date,
      endDate as Date
    );

    if (!performance) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Employee not found',
        },
      });
    }

    routeLogger.info('Employee performance retrieved', {
      userId: req.user?.id,
      employeeId,
    });

    return res.json({
      data: performance,
    });
  })
);

/**
 * GET /api/employee-performance
 * Get performance metrics for all employees
 */
performanceRouter.get(
  '/',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const performance = await getAllEmployeesPerformance(
      startDate as Date,
      endDate as Date
    );

    routeLogger.info('All employees performance retrieved', {
      userId: req.user?.id,
      employeeCount: performance.length,
    });

    return res.json({
      data: performance,
      meta: {
        count: performance.length,
      },
    });
  })
);

/**
 * GET /api/employee-performance/top
 * Get top performers
 */
performanceRouter.get(
  '/top',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('criteria').optional().isIn(['revenue', 'jobs', 'efficiency']),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, criteria, limit } = req.query;

    const topPerformers = await getTopPerformers(
      startDate as Date,
      endDate as Date,
      (criteria as 'revenue' | 'jobs' | 'efficiency') || 'revenue',
      limit ? parseInt(limit as string, 10) : 10
    );

    return res.json({
      data: topPerformers,
      meta: {
        count: topPerformers.length,
        criteria: criteria || 'revenue',
      },
    });
  })
);

export default performanceRouter;

