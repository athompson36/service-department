/**
 * Job Automation API Routes
 * Handles automated job assignments and workflow automation
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { validateRequest } from '../middleware/validation';
import { body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  autoAssignEmployeesToJob,
  autoAssignEmployeesToJobs,
  AssignmentRule,
} from '../services/jobAssignmentAutomationService';

const automationRouter = Router();
const routeLogger = logger.withContext('JobAutomationRoutes');

// Apply authentication to all routes
automationRouter.use(requireAuth);

/**
 * POST /api/job-automation/assign
 * Automatically assign employees to a job
 */
automationRouter.post(
  '/assign',
  requireAdmin,
  [
    body('jobId').isString().notEmpty(),
    body('rules').optional().isArray(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId, rules } = req.body;

    const result = await autoAssignEmployeesToJob(jobId, rules as AssignmentRule[] | undefined);

    routeLogger.info('Auto-assignment completed', {
      userId: req.user?.id,
      jobId,
      assigned: result.assigned,
      assignedCount: result.assignedEmployees.length,
    });

    return res.json({
      data: result,
    });
  })
);

/**
 * POST /api/job-automation/assign-bulk
 * Automatically assign employees to multiple jobs (admin only)
 */
automationRouter.post(
  '/assign-bulk',
  requireAdmin,
  [
    body('jobIds').isArray().notEmpty(),
    body('jobIds.*').isString(),
    body('rules').optional().isArray(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobIds, rules } = req.body;

    const results = await autoAssignEmployeesToJobs(jobIds, rules as AssignmentRule[] | undefined);

    const resultsMap: Record<string, any> = {};
    for (const [jobId, result] of results.entries()) {
      resultsMap[jobId] = result;
    }

    const assignedCount = Array.from(results.values()).filter(r => r.assigned).length;

    routeLogger.info('Bulk auto-assignment completed', {
      userId: req.user?.id,
      jobCount: jobIds.length,
      assignedCount,
    });

    return res.json({
      data: resultsMap,
      meta: {
        totalJobs: jobIds.length,
        assignedJobs: assignedCount,
      },
    });
  })
);

export default automationRouter;

