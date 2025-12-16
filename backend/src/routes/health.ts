/**
 * Health Check Routes
 * 
 * Comprehensive health monitoring endpoints
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import rateLimit from 'express-rate-limit';
import {
  getSystemHealth,
  getEndpointHealth,
  checkDatabaseHealth,
  getEndpointMetrics,
  clearMetrics,
  SystemHealth,
  EndpointHealth,
} from '../services/healthMonitoringService';

export const healthRouter = Router();

// Rate limiting for health endpoints (more lenient for monitoring)
const healthRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // Increased from 60 to 120 requests per minute for health monitoring
  message: 'Too many health check requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

const adminHealthRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // Increased from 30 to 60 requests per minute for admin endpoints
  message: 'Too many health check requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

/**
 * GET /api/health
 * Basic health check (public)
 * Throttled for performance
 */
healthRouter.get('/', healthRateLimiter, async (req: Request, res: Response) => {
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
healthRouter.get('/database', healthRateLimiter, authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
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
 * Throttled and optimized
 */
healthRouter.get('/endpoints', adminHealthRateLimiter, authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const endpoints = getEndpointHealth();
    
    res.json({
      data: endpoints,
      summary: {
        total: endpoints.length,
        healthy: endpoints.filter(e => e.status === 'healthy').length,
        degraded: endpoints.filter(e => e.status === 'degraded').length,
        down: endpoints.filter(e => e.status === 'down').length,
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
healthRouter.get('/endpoints/:method/:path(*)', adminHealthRateLimiter, authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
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
healthRouter.get('/system', adminHealthRateLimiter, authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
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
healthRouter.get('/metrics', adminHealthRateLimiter, authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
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
healthRouter.post('/reset-metrics', adminHealthRateLimiter, authenticateApiKey, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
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

