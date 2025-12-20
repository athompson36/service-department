/**
 * Job Cost Tracking API Routes
 * Handles job cost calculation and tracking
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateApiKey } from '../middleware/auth';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  calculateJobCosts,
  getJobsCostSummary,
  getCostTrends,
} from '../services/jobCostTrackingService';

const jobCostsRouter = Router();
const routeLogger = logger.withContext('JobCostsRoutes');

// Apply authentication to all routes
jobCostsRouter.use(authenticateApiKey);

/**
 * GET /api/job-costs/:jobId
 * Get comprehensive cost breakdown for a job
 */
jobCostsRouter.get(
  '/:jobId',
  [param('jobId').isString().notEmpty()],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = (req as any).params;

    const breakdown = await calculateJobCosts(jobId);

    routeLogger.info('Job costs calculated', {
      userId: req.user?.id,
      jobId,
      totalCost: breakdown.totalCost,
      profit: breakdown.profit,
    });

    return res.json({
      data: breakdown,
    });
  })
);

/**
 * POST /api/job-costs/summary
 * Get cost summary for multiple jobs
 */
jobCostsRouter.post(
  '/summary',
  [
    body('jobIds').isArray().notEmpty(),
    body('jobIds.*').isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobIds } = (req as any).body;

    const summary = await getJobsCostSummary(jobIds);

    routeLogger.info('Jobs cost summary calculated', {
      userId: req.user?.id,
      jobCount: jobIds.length,
    });

    return res.json({
      data: summary,
    });
  })
);

/**
 * GET /api/job-costs/trends
 * Get cost trends over time
 */
jobCostsRouter.get(
  '/trends',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('groupBy').optional().isIn(['day', 'week', 'month']),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, groupBy } = (req as any).query;

    const trends = await getCostTrends({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      groupBy: groupBy as 'day' | 'week' | 'month' | undefined,
    });

    routeLogger.info('Cost trends retrieved', {
      userId: req.user?.id,
      periodCount: trends.length,
    });

    return res.json({
      data: trends,
      meta: {
        count: trends.length,
      },
    });
  })
);

export default jobCostsRouter;

