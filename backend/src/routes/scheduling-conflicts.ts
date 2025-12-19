/**
 * Scheduling Conflicts API Routes
 * Handles scheduling conflict detection and resolution
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { validateRequest } from '../middleware/validation';
import { body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  checkSchedulingConflicts,
  checkBulkSchedulingConflicts,
} from '../services/schedulingConflictService';

const conflictsRouter = Router();
const routeLogger = logger.withContext('SchedulingConflictsRoutes');

// Apply authentication to all routes
conflictsRouter.use(requireAuth);

/**
 * POST /api/scheduling-conflicts/check
 * Check for scheduling conflicts for a job
 */
conflictsRouter.post(
  '/check',
  [
    body('jobId').isString().notEmpty(),
    body('scheduledFor').isISO8601().toDate(),
    body('scheduledDuration').isInt({ min: 1 }),
    body('employeeIds').optional().isArray(),
    body('employeeIds.*').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId, scheduledFor, scheduledDuration, employeeIds } = req.body;

    const result = await checkSchedulingConflicts(
      jobId,
      scheduledFor,
      scheduledDuration,
      employeeIds
    );

    routeLogger.info('Scheduling conflicts checked', {
      userId: req.user?.id,
      jobId,
      hasConflicts: result.hasConflicts,
      conflictCount: result.conflicts.length,
    });

    return res.json({
      data: result,
    });
  })
);

/**
 * POST /api/scheduling-conflicts/check-bulk
 * Check for scheduling conflicts for multiple jobs (admin only)
 */
conflictsRouter.post(
  '/check-bulk',
  requireAdmin,
  [
    body('jobIds').isArray().notEmpty(),
    body('jobIds.*').isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobIds } = req.body;

    const results = await checkBulkSchedulingConflicts(jobIds);

    const conflictsMap: Record<string, any> = {};
    for (const [jobId, result] of results.entries()) {
      conflictsMap[jobId] = result;
    }

    routeLogger.info('Bulk scheduling conflicts checked', {
      userId: req.user?.id,
      jobCount: jobIds.length,
      jobsWithConflicts: Array.from(results.values()).filter(r => r.hasConflicts).length,
    });

    return res.json({
      data: conflictsMap,
      meta: {
        totalJobs: jobIds.length,
        jobsWithConflicts: Array.from(results.values()).filter(r => r.hasConflicts).length,
      },
    });
  })
);

export default conflictsRouter;

