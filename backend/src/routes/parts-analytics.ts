/**
 * Parts Analytics API Routes
 * Handles parts usage analytics and pricing history
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getPartUsageStats,
  getAllPartsUsageStats,
  getPartsUsageTrends,
  getCategoryUsageStats,
  getMostUsedParts,
} from '../services/partsAnalyticsService';
import {
  getPartPricingHistory,
  getMultiplePartsPricingHistory,
  getPartsWithPriceChanges,
} from '../services/partsPricingHistoryService';

const partsAnalyticsRouter = Router();
const routeLogger = logger.withContext('PartsAnalyticsRoutes');

// Apply authentication to all routes
partsAnalyticsRouter.use(requireAuth);

/**
 * GET /api/parts-analytics/part/:partId
 * Get usage statistics for a specific part
 */
partsAnalyticsRouter.get(
  '/part/:partId',
  [
    param('partId').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { startDate, endDate } = req.query;

    const stats = await getPartUsageStats(partId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    if (!stats) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Part not found',
        },
      });
    }

    return res.json({
      data: stats,
    });
  })
);

/**
 * GET /api/parts-analytics/usage
 * Get usage statistics for all parts
 */
partsAnalyticsRouter.get(
  '/usage',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('category').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
    query('sortBy').optional().isIn(['usage', 'cost', 'frequency']),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, category, limit, sortBy } = req.query;

    const stats = await getAllPartsUsageStats({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      category: category as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      sortBy: sortBy as 'usage' | 'cost' | 'frequency' | undefined,
    });

    return res.json({
      data: stats,
      meta: {
        count: stats.length,
      },
    });
  })
);

/**
 * GET /api/parts-analytics/trends
 * Get usage trends over time
 */
partsAnalyticsRouter.get(
  '/trends',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('groupBy').optional().isIn(['day', 'week', 'month']),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, groupBy, limit } = req.query;

    const trends = await getPartsUsageTrends({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      groupBy: groupBy as 'day' | 'week' | 'month' | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: trends,
      meta: {
        count: trends.length,
      },
    });
  })
);

/**
 * GET /api/parts-analytics/categories
 * Get usage statistics by category
 */
partsAnalyticsRouter.get(
  '/categories',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const stats = await getCategoryUsageStats({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    return res.json({
      data: stats,
      meta: {
        count: stats.length,
      },
    });
  })
);

/**
 * GET /api/parts-analytics/most-used
 * Get most used parts
 */
partsAnalyticsRouter.get(
  '/most-used',
  [
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { limit, startDate, endDate } = req.query;

    const parts = await getMostUsedParts({
      limit: limit ? parseInt(limit as string, 10) : undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    return res.json({
      data: parts,
      meta: {
        count: parts.length,
      },
    });
  })
);

/**
 * GET /api/parts-analytics/pricing/:partId
 * Get pricing history for a specific part
 */
partsAnalyticsRouter.get(
  '/pricing/:partId',
  [
    param('partId').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('supplierId').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { startDate, endDate, supplierId } = req.query;

    const history = await getPartPricingHistory(partId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      supplierId: supplierId as string | undefined,
    });

    if (!history) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Part not found',
        },
      });
    }

    return res.json({
      data: history,
    });
  })
);

/**
 * POST /api/parts-analytics/pricing/bulk
 * Get pricing history for multiple parts
 */
partsAnalyticsRouter.post(
  '/pricing/bulk',
  [
    query('partIds').isArray().notEmpty(),
    query('partIds.*').isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partIds } = req.body;
    const { startDate, endDate } = req.query;

    const results = await getMultiplePartsPricingHistory(partIds, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
    });

    const historyMap: Record<string, any> = {};
    for (const [partId, history] of results.entries()) {
      historyMap[partId] = history;
    }

    return res.json({
      data: historyMap,
      meta: {
        count: results.size,
      },
    });
  })
);

/**
 * GET /api/parts-analytics/pricing/changes
 * Get parts with significant price changes
 */
partsAnalyticsRouter.get(
  '/pricing/changes',
  [
    query('minChangePercent').optional().isFloat({ min: 0, max: 1000 }),
    query('trend').optional().isIn(['increasing', 'decreasing']),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { minChangePercent, trend, limit } = req.query;

    const parts = await getPartsWithPriceChanges({
      minChangePercent: minChangePercent
        ? parseFloat(minChangePercent as string)
        : undefined,
      trend: trend as 'increasing' | 'decreasing' | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: parts,
      meta: {
        count: parts.length,
      },
    });
  })
);

export default partsAnalyticsRouter;

