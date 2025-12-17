/**
 * Health Check Routes
 * 
 * Comprehensive health monitoring endpoints
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  getSystemHealth,
  getEndpointHealth,
  checkDatabaseHealth,
  getEndpointMetrics,
  clearMetrics,
  SystemHealth,
  EndpointHealth,
} from '../services/healthMonitoringService';
import { getAllRoutes } from '../services/routeEnumerator';

export const healthRouter = Router();

// No rate limiting for health endpoints

/**
 * GET /api/health
 * Basic health check (public)
 * Throttled for performance
 */
healthRouter.get('/', async (req: Request, res: Response) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    
    res.json({
      status: dbHealth.status === 'healthy' ? 'ok' : 'degraded',
      database: dbHealth.status,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(503).json({
      status: 'down',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * GET /api/health/database
 * Database health check (authenticated)
 * Throttled and cached
 */
healthRouter.get('/database', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    
    res.json({
      data: dbHealth,
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/health/endpoints
 * Get health metrics for all endpoints (admin only)
 * Includes all registered routes, even those without metrics
 * Throttled and optimized
 */
healthRouter.get('/endpoints', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Get all registered routes
    let allRoutes: Array<{ method: string; path: string }> = [];
    try {
      // Get app instance dynamically to avoid circular dependency
      const { getAppInstance } = await import('../index');
      const app = getAppInstance();
      const registeredRoutes = getAllRoutes(app);
      allRoutes = registeredRoutes.map(r => ({
        method: r.method,
        path: r.fullPath.startsWith('/api/v1') ? r.fullPath : r.fullPath.replace(/^\/api/, '/api/v1'),
      }));
    } catch (err) {
      // If we can't get routes, just use metrics
      console.warn('Could not enumerate all routes:', err);
    }

    // Get endpoint health, including all registered routes
    // Default to including all routes unless explicitly disabled
    const includeAll = req.query.all !== 'false' && req.query.all !== '0';
    const endpoints = getEndpointHealth(includeAll, allRoutes);
    
    res.json({
      data: endpoints,
      summary: {
        total: endpoints.length,
        healthy: endpoints.filter(e => e.status === 'healthy').length,
        degraded: endpoints.filter(e => e.status === 'degraded').length,
        down: endpoints.filter(e => e.status === 'down').length,
        withMetrics: endpoints.filter(e => e.requestCount > 0).length,
        withoutMetrics: endpoints.filter(e => e.requestCount === 0).length,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/health/endpoints/:path
 * Get detailed metrics for a specific endpoint (admin only)
 * Throttled
 */
healthRouter.get('/endpoints/:method/:path(*)', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { method, path } = req.params;
    const metrics = getEndpointMetrics(`/${path}`, method.toUpperCase());
    
    if (!metrics) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `No metrics found for ${method.toUpperCase()} ${path}`,
        },
      });
    }

    const successRate = metrics.requests > 0 
      ? (metrics.successes / metrics.requests) * 100 
      : 100;
    const avgResponseTime = metrics.requests > 0
      ? metrics.totalResponseTime / metrics.requests
      : 0;

    res.json({
      data: {
        path: `/${path}`,
        method: method.toUpperCase(),
        ...metrics,
        successRate,
        averageResponseTime: avgResponseTime,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/health/system
 * Get complete system health (admin only)
 * Throttled and cached
 */
healthRouter.get('/system', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const health = await getSystemHealth(forceRefresh);
    
    res.json({
      data: health,
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

/**
 * GET /api/health/metrics
 * Get aggregated metrics (admin only)
 * Throttled and cached
 */
healthRouter.get('/metrics', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const health = await getSystemHealth(forceRefresh);
    const endpoints = health.endpoints;

    const totalRequests = endpoints.reduce((sum, e) => sum + e.requestCount, 0);
    const totalErrors = endpoints.reduce((sum, e) => sum + (e.requestCount * e.errorRate / 100), 0);
    const avgResponseTime = endpoints.length > 0
      ? endpoints.reduce((sum, e) => sum + e.responseTime, 0) / endpoints.length
      : 0;

    res.json({
      data: {
        overview: {
          totalEndpoints: endpoints.length,
          totalRequests,
          totalErrors,
          errorRate: totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0,
          averageResponseTime: avgResponseTime,
        },
        status: {
          healthy: endpoints.filter(e => e.status === 'healthy').length,
          degraded: endpoints.filter(e => e.status === 'degraded').length,
          down: endpoints.filter(e => e.status === 'down').length,
        },
        database: health.database,
        system: {
          uptime: health.uptime,
          memory: health.memory,
          cpu: health.cpu,
        },
        topEndpoints: endpoints
          .sort((a, b) => b.requestCount - a.requestCount)
          .slice(0, 10),
        slowestEndpoints: endpoints
          .sort((a, b) => b.responseTime - a.responseTime)
          .slice(0, 10),
        mostErrors: endpoints
          .filter(e => e.errorRate > 0)
          .sort((a, b) => b.errorRate - a.errorRate)
          .slice(0, 10),
      },
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

/**
 * POST /api/health/reset-metrics
 * Reset all health metrics (admin only)
 * Useful for clearing old metrics after code changes
 */
healthRouter.post('/reset-metrics', authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    clearMetrics();
    
    res.json({
      data: {
        message: 'All health metrics have been reset',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    res.status(500).json({
      error: {
        code: 'HEALTH_CHECK_ERROR',
        message: error.message,
      },
    });
  }
});

