/**
 * Metrics API Routes
 * Provides performance and system metrics
 */

import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { performanceMonitor } from '../utils/performanceMonitor';
import { logger } from '../utils/logger';
import { authenticateApiKey } from '../middleware/auth';

const router = Router();

/**
 * GET /api/metrics
 * Get application performance metrics
 */
router.get(
  '/',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    logger.info('GET /api/metrics');
    
    const metrics = performanceMonitor.getMetrics();
    
    res.json({
      success: true,
      data: metrics,
    });
  })
);

/**
 * GET /api/metrics/system
 * Get system metrics (memory, uptime, database)
 */
router.get(
  '/system',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    logger.info('GET /api/metrics/system');
    
    const systemMetrics = await performanceMonitor.getSystemMetrics();
    
    res.json({
      success: true,
      data: systemMetrics,
    });
  })
);

/**
 * GET /api/metrics/endpoint/:endpoint
 * Get metrics for specific endpoint
 */
router.get(
  '/endpoint/:endpoint',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    const endpoint = decodeURIComponent(req.params.endpoint);
    logger.info(`GET /api/metrics/endpoint/${endpoint}`);
    
    const endpointMetrics = performanceMonitor.getEndpointMetrics(endpoint);
    
    if (!endpointMetrics) {
      return res.status(404).json({
        success: false,
        error: 'Endpoint not found',
      });
    }
    
    res.json({
      success: true,
      data: endpointMetrics,
    });
  })
);

/**
 * POST /api/metrics/reset
 * Reset performance metrics (admin only)
 */
router.post(
  '/reset',
  authenticateApiKey,
  asyncHandler(async (req: any, res: any) => {
    logger.info('POST /api/metrics/reset');
    
    performanceMonitor.reset();
    
    res.json({
      success: true,
      message: 'Metrics reset',
    });
  })
);

export default router;

