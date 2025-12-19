/**
 * Employee Scheduling API Routes
 * Handles employee scheduling and availability
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getEmployeeSchedule,
  getAllEmployeesSchedules,
  getAvailableEmployees,
  requestTimeOff,
  getTimeOffRequests,
} from '../services/employeeSchedulingService';

const schedulingRouter = Router();
const routeLogger = logger.withContext('EmployeeSchedulingRoutes');

// Apply authentication to all routes
schedulingRouter.use(requireAuth);

/**
 * GET /api/employee-scheduling/:employeeId
 * Get employee schedule for a date range
 */
schedulingRouter.get(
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
          message: 'You do not have permission to view this employee\'s schedule',
        },
      });
    }

    const schedule = await getEmployeeSchedule(
      employeeId,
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
 * GET /api/employee-scheduling
 * Get all employees' schedules
 */
schedulingRouter.get(
  '/',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('employeeIds').optional().isArray(),
    query('employeeIds.*').optional().isString(),
    query('includeAvailable').optional().isBoolean(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, employeeIds, includeAvailable } = req.query;

    const schedules = await getAllEmployeesSchedules(
      startDate as Date,
      endDate as Date,
      {
        employeeIds: employeeIds as string[] | undefined,
        includeAvailable: includeAvailable === 'true',
      }
    );

    return res.json({
      data: schedules,
      meta: {
        count: schedules.length,
      },
    });
  })
);

/**
 * GET /api/employee-scheduling/available
 * Get available employees for a time slot
 */
schedulingRouter.get(
  '/available',
  [
    query('startTime').isISO8601().toDate(),
    query('duration').isInt({ min: 1 }),
    query('excludeEmployeeIds').optional().isArray(),
    query('excludeEmployeeIds.*').optional().isString(),
    query('requiredSkills').optional().isArray(),
    query('requiredSkills.*').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startTime, duration, excludeEmployeeIds, requiredSkills } = req.query;

    const available = await getAvailableEmployees(
      startTime as Date,
      parseInt(duration as string, 10),
      {
        excludeEmployeeIds: excludeEmployeeIds as string[] | undefined,
        requiredSkills: requiredSkills as string[] | undefined,
      }
    );

    return res.json({
      data: available,
      meta: {
        count: available.length,
        availableCount: available.filter(a => a.available).length,
      },
    });
  })
);

/**
 * POST /api/employee-scheduling/:employeeId/time-off
 * Request time off
 */
schedulingRouter.post(
  '/:employeeId/time-off',
  [
    param('employeeId').isString().notEmpty(),
    body('startDate').isISO8601().toDate(),
    body('endDate').isISO8601().toDate(),
    body('type').isIn(['vacation', 'sick', 'personal', 'holiday', 'other']),
    body('notes').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { employeeId } = req.params;
    const { startDate, endDate, type, notes } = req.body;

    // Check if user has permission (admin or own employee ID)
    if (req.user?.role !== 'admin' && req.user?.id !== employeeId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You can only request time off for yourself',
        },
      });
    }

    const request = await requestTimeOff(employeeId, {
      startDate,
      endDate,
      type,
      notes,
    });

    return res.status(201).json({
      data: request,
      message: 'Time off request submitted',
    });
  })
);

/**
 * GET /api/employee-scheduling/time-off
 * Get time off requests
 */
schedulingRouter.get(
  '/time-off',
  [
    query('employeeId').optional().isString(),
    query('status').optional().isIn(['pending', 'approved', 'rejected']),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { employeeId, status, startDate, endDate } = req.query;

    const requests = await getTimeOffRequests({
      employeeId: employeeId as string | undefined,
      status: status as any,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    return res.json({
      data: requests,
      meta: {
        count: requests.length,
      },
    });
  })
);

export default schedulingRouter;

