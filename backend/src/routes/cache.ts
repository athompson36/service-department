/**
 * Cache Routes
 * API endpoints for cache management
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import * as cacheService from '../services/cacheService';
import { validateId } from '../utils/validation';

const cacheRouter = Router();
const routeLogger = logger.withContext('CacheRoutes');

// All routes require authentication and admin access
cacheRouter.use(authenticateApiKey);
cacheRouter.use(requireAdmin);

/**
 * GET /api/cache/stats
 * Get cache statistics
 */
cacheRouter.get('/stats', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Getting cache statistics');

  const stats = await cacheService.getStats();

  res.json({
    success: true,
    data: stats,
  });
}));

/**
 * DELETE /api/cache/:key
 * Delete a specific cache key
 */
cacheRouter.delete('/:key', asyncHandler(async (req, res: Response) => {
  const { key } = req.params;

  routeLogger.debug('Deleting cache key', { key });

  await cacheService.del(key);

  res.json({
    success: true,
    message: `Cache key ${key} deleted`,
  });
}));

/**
 * DELETE /api/cache/pattern/:pattern
 * Delete cache keys matching pattern
 */
cacheRouter.delete('/pattern/:pattern', asyncHandler(async (req, res: Response) => {
  const { pattern } = req.params;

  routeLogger.debug('Deleting cache keys by pattern', { pattern });

  await cacheService.delPattern(pattern);

  res.json({
    success: true,
    message: `Cache keys matching pattern ${pattern} deleted`,
  });
}));

/**
 * POST /api/cache/clear
 * Clear all cache
 */
cacheRouter.post('/clear', asyncHandler(async (req, res: Response) => {
  const { confirm } = req.body;

  if (confirm !== true && confirm !== 'true') {
    throw new ValidationError('Confirmation required. Set confirm=true in request body.');
  }

  routeLogger.debug('Clearing all cache');

  await cacheService.clear();

  res.json({
    success: true,
    message: 'All cache cleared',
  });
}));

export default cacheRouter;

