/**
 * AI Agent Monitoring Routes
 * API endpoints for monitoring AI agent performance and costs
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler } from '../utils/errors';
import { logger } from '../utils/logger';
import { aiAgentMonitoring } from '../services/aiAgentMonitoring';
import { aiCostTracking } from '../services/aiCostTracking';
import { aiAgentCache } from '../services/aiAgentCache';
import { AgentId } from '../config/aiAgents';

const monitoringRouter = Router();
const routeLogger = logger.withContext('AIAgentMonitoringRoutes');

// All routes require authentication and admin access
monitoringRouter.use(authenticateApiKey);
monitoringRouter.use(requireAdmin);

/**
 * GET /api/ai-agent-monitoring/metrics
 * Get metrics for all agents or a specific agent
 */
monitoringRouter.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.query;

  if (agentId) {
    const metrics = await aiAgentMonitoring.getAgentMetrics(agentId as AgentId);
    routeLogger.debug('Retrieved agent metrics', { agentId });
    res.json({
      success: true,
      data: metrics,
    });
  } else {
    const metrics = await aiAgentMonitoring.getAllAgentMetrics();
    routeLogger.debug('Retrieved all agent metrics');
    res.json({
      success: true,
      data: metrics,
    });
  }
}));

/**
 * GET /api/ai-agent-monitoring/health
 * Get health status for all agents or a specific agent
 */
monitoringRouter.get('/health', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.query;

  if (agentId) {
    const health = await aiAgentMonitoring.getAgentHealth(agentId as AgentId);
    routeLogger.debug('Retrieved agent health', { agentId });
    res.json({
      success: true,
      data: health,
    });
  } else {
    // Get health for all agents
    const allMetrics = await aiAgentMonitoring.getAllAgentMetrics();
    const healthStatuses = await Promise.all(
      allMetrics.map(metrics => aiAgentMonitoring.getAgentHealth(metrics.agentId))
    );
    routeLogger.debug('Retrieved all agent health statuses');
    res.json({
      success: true,
      data: healthStatuses,
    });
  }
}));

/**
 * GET /api/ai-agent-monitoring/cost-summary
 * Get cost summary for AI usage
 */
monitoringRouter.get('/cost-summary', asyncHandler(async (req, res: Response) => {
  const { startDate, endDate } = req.query;

  const start = startDate ? new Date(startDate as string) : undefined;
  const end = endDate ? new Date(endDate as string) : undefined;

  const summary = aiCostTracking.getCostSummary(start, end);
  routeLogger.debug('Retrieved cost summary', { startDate: start, endDate: end });
  res.json({
    success: true,
    data: summary,
  });
}));

/**
 * GET /api/ai-agent-monitoring/cost-by-agent
 * Get cost breakdown by agent
 */
monitoringRouter.get('/cost-by-agent', asyncHandler(async (req: Request, res: Response) => {
  const { agentId, startDate, endDate } = req.query;

  if (agentId) {
    const start = startDate ? new Date(startDate as string) : undefined;
    const end = endDate ? new Date(endDate as string) : undefined;
    const cost = aiCostTracking.getCostByAgent(agentId as AgentId, start, end);
    routeLogger.debug('Retrieved cost by agent', { agentId });
    res.json({
      success: true,
      data: { agentId, cost },
    });
  } else {
    const summary = aiCostTracking.getCostSummary();
    routeLogger.debug('Retrieved cost by agent (all)');
    res.json({
      success: true,
      data: summary.costByAgent,
    });
  }
}));

/**
 * GET /api/ai-agent-monitoring/cost-by-model
 * Get cost breakdown by model
 */
monitoringRouter.get('/cost-by-model', asyncHandler(async (req, res: Response) => {
  const { model, startDate, endDate } = req.query;

  if (model) {
    const start = startDate ? new Date(startDate as string) : undefined;
    const end = endDate ? new Date(endDate as string) : undefined;
    const cost = aiCostTracking.getCostByModel(model as string, start, end);
    routeLogger.debug('Retrieved cost by model', { model });
    res.json({
      success: true,
      data: { model, cost },
    });
  } else {
    const summary = aiCostTracking.getCostSummary();
    routeLogger.debug('Retrieved cost by model (all)');
    res.json({
      success: true,
      data: summary.costByModel,
    });
  }
}));

/**
 * GET /api/ai-agent-monitoring/cost-trend
 * Get daily cost trend
 */
monitoringRouter.get('/cost-trend', asyncHandler(async (req, res: Response) => {
  const { days } = req.query;
  const daysCount = days ? parseInt(days as string) : 30;

  const trend = aiCostTracking.getDailyCostTrend(daysCount);
  routeLogger.debug('Retrieved cost trend', { days: daysCount });
  res.json({
    success: true,
    data: trend,
  });
}));

/**
 * GET /api/ai-agent-monitoring/top-cost-drivers
 * Get top cost drivers
 */
monitoringRouter.get('/top-cost-drivers', asyncHandler(async (req, res: Response) => {
  const { limit } = req.query;
  const limitCount = limit ? parseInt(limit as string) : 10;

  const drivers = aiCostTracking.getTopCostDrivers(limitCount);
  routeLogger.debug('Retrieved top cost drivers', { limit: limitCount });
  res.json({
    success: true,
    data: drivers,
  });
}));

/**
 * GET /api/ai-agent-monitoring/cache-stats
 * Get cache statistics
 */
monitoringRouter.get('/cache-stats', asyncHandler(async (req, res: Response) => {
  const stats = aiAgentCache.getStats();
  routeLogger.debug('Retrieved cache stats');
  res.json({
    success: true,
    data: stats,
  });
}));

/**
 * POST /api/ai-agent-monitoring/cache/clear
 * Clear agent cache
 */
monitoringRouter.post('/cache/clear', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.body;

  if (agentId) {
    aiAgentCache.clearAgent(agentId);
    routeLogger.info('Cleared agent cache', { agentId });
  } else {
    aiAgentCache.clear();
    routeLogger.info('Cleared all cache');
  }

  res.json({
    success: true,
    message: agentId ? `Cache cleared for agent ${agentId}` : 'All cache cleared',
  });
}));

export default monitoringRouter;

