/**
 * Context Optimization Routes
 * API endpoints for managing and optimizing AI agent context files
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { contextOptimizationService } from '../services/contextOptimizationService';
import { AgentId, loadAgentContext, saveAgentContext } from '../config/aiAgents';
import { getAllAgentStatuses } from '../services/aiAgentService';
import { validateId } from '../utils/validation';

const optimizationRouter = Router();
const routeLogger = logger.withContext('ContextOptimizationRoutes');

// All routes require authentication and admin access
optimizationRouter.use(authenticateApiKey);
optimizationRouter.use(requireAdmin);

/**
 * GET /api/context-optimization/stats
 * Get context statistics for all agents or a specific agent
 */
optimizationRouter.get('/stats', asyncHandler(async (req, res: Response) => {
  const { agentId } = req.query;

  if (agentId) {
    if (!validateId(agentId as string)) {
      throw new ValidationError('Invalid agentId format');
    }

    const stats = contextOptimizationService.getContextStatistics(agentId as AgentId);
    routeLogger.debug('Retrieved context statistics', { agentId });
    res.json({
      success: true,
      data: stats,
    });
  } else {
    // Get stats for all agents
    const allAgents = getAllAgentStatuses();
    const stats = allAgents
      .filter((a: any) => a.enabled && a.configured)
      .map((agent: any) => ({
        agentId: agent.id,
        ...contextOptimizationService.getContextStatistics(agent.id),
      }));

    routeLogger.debug('Retrieved context statistics for all agents');
    res.json({
      success: true,
      data: stats,
    });
  }
}));

/**
 * POST /api/context-optimization/optimize
 * Optimize context for a specific agent
 */
optimizationRouter.post('/optimize', asyncHandler(async (req, res: Response) => {
  const { agentId, dryRun } = req.body;

  if (!agentId) {
    throw new ValidationError('agentId is required');
  }

  if (!validateId(agentId)) {
    throw new ValidationError('Invalid agentId format');
  }

  const isDryRun = dryRun === true;
  const result = await contextOptimizationService.applyOptimizedContext(agentId as AgentId, isDryRun);

  routeLogger.info('Context optimization completed', { 
    agentId, 
    dryRun: isDryRun,
    reduction: `${result.reduction.toFixed(1)}%`,
  });

  res.json({
    success: true,
    data: result,
    applied: !isDryRun,
  });
}));

/**
 * POST /api/context-optimization/optimize-all
 * Optimize contexts for all agents
 */
optimizationRouter.post('/optimize-all', asyncHandler(async (req, res: Response) => {
  const { dryRun } = req.body;
  const isDryRun = dryRun === true;

  const results = await contextOptimizationService.optimizeAllContexts();
  
  // Apply optimizations if not dry run
  if (!isDryRun) {
    for (const result of results) {
      try {
        await contextOptimizationService.applyOptimizedContext(result.agentId, false);
      } catch (error) {
        routeLogger.error(`Error applying optimization for ${result.agentId}`, error instanceof Error ? error : new Error(String(error)));
      }
    }
  }

  routeLogger.info('Bulk context optimization completed', { 
    count: results.length,
    dryRun: isDryRun,
  });

  res.json({
    success: true,
    data: results,
    applied: !isDryRun,
  });
}));

/**
 * GET /api/context-optimization/:agentId/preview
 * Preview optimization for an agent without applying
 */
optimizationRouter.get('/:agentId/preview', asyncHandler(async (req, res: Response) => {
  const { agentId } = req.params;

  if (!validateId(agentId)) {
    throw new ValidationError('Invalid agentId format');
  }

  const original = loadAgentContext(agentId as AgentId);
  const result = await contextOptimizationService.optimizeContext(agentId as AgentId);
  
  // Get optimized context
  const optimized = contextOptimizationService.applyOptimizations(original, agentId as AgentId);
  
  const comparison = contextOptimizationService.compareContexts(original, optimized);

  routeLogger.debug('Generated optimization preview', { agentId });
  res.json({
    success: true,
    data: {
      ...result,
      comparison,
      original: original.substring(0, 1000) + (original.length > 1000 ? '...' : ''),
      optimized: optimized.substring(0, 1000) + (optimized.length > 1000 ? '...' : ''),
    },
  });
}));

/**
 * GET /api/context-optimization/:agentId
 * Get current context for an agent
 */
optimizationRouter.get('/:agentId', asyncHandler(async (req, res: Response) => {
  const { agentId } = req.params;

  if (!validateId(agentId)) {
    throw new ValidationError('Invalid agentId format');
  }

  const context = loadAgentContext(agentId as AgentId);
  const stats = contextOptimizationService.getContextStatistics(agentId as AgentId);

  routeLogger.debug('Retrieved context', { agentId });
  res.json({
    success: true,
    data: {
      context,
      stats,
    },
  });
}));

/**
 * PUT /api/context-optimization/:agentId
 * Update context for an agent
 */
optimizationRouter.put('/:agentId', asyncHandler(async (req, res: Response) => {
  const { agentId } = req.params;
  const { context } = req.body;

  if (!validateId(agentId)) {
    throw new ValidationError('Invalid agentId format');
  }

  if (!context || typeof context !== 'string') {
    throw new ValidationError('Context is required and must be a string');
  }

  if (context.length > 50000) {
    throw new ValidationError('Context exceeds maximum length of 50000 characters');
  }

  saveAgentContext(agentId as AgentId, context);
  const stats = contextOptimizationService.getContextStatistics(agentId as AgentId);

  routeLogger.info('Updated context', { agentId, length: context.length });
  res.json({
    success: true,
    message: 'Context updated successfully',
    data: {
      stats,
    },
  });
}));

export default optimizationRouter;

