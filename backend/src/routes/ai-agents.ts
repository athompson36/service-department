/**
 * AI Agents Routes
 * 
 * Manages AI agent configurations, contexts, and settings
 */

import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import {
  getAllAgentConfigs,
  getAgentConfig,
  loadAgentContext,
  saveAgentContext,
  AgentId,
  AI_AGENTS,
} from '../config/aiAgents';
import { executeAgentTask, executeAgentTaskStream, isAgentEnabled, getAgentStatus, getAllAgentStatuses } from '../services/aiAgentService';
import { validateId, sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, NotFoundError, ValidationError, ForbiddenError } from '../utils/errors';

/**
 * Require admin role middleware
 */
function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required',
      },
    });
    return;
  }
  next();
}

export const aiAgentsRouter = Router();
const routeLogger = logger.withContext('AIAgentsRoute');

// All routes require authentication
aiAgentsRouter.use(authenticateApiKey);

/**
 * GET /api/ai-agents
 * List all AI agents with their configurations (predefined + custom)
 */
aiAgentsRouter.get('/', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Fetching all AI agents');
  
  // Get predefined agents from config
  const configs = getAllAgentConfigs();
  const statuses = getAllAgentStatuses();

  // Merge configs with statuses for predefined agents
  const predefinedAgents = configs.map(config => {
    const status = statuses.find((s: { id: string }) => s.id === config.id);
    return {
      id: config.id,
      name: config.name,
      description: config.description,
      model: config.defaultModel,
      defaultModel: config.defaultModel,
      status: status?.configured ? 'active' : 'inactive',
      enabled: config.enabled && (status?.configured || false),
      configured: status?.configured || false,
      contextLoaded: status?.contextLoaded || false,
      isPredefined: true,
    };
  });

  // Get custom agents from database
  const customAgents = await prisma.aIAgent.findMany({
    orderBy: {
      createdAt: 'desc',
    },
  });

  // Format custom agents to match frontend expectations
  const formattedCustomAgents = customAgents.map(agent => ({
    id: agent.id,
    name: agent.name,
    description: agent.description,
    model: agent.model || agent.defaultModel,
    defaultModel: agent.defaultModel || agent.model,
    status: agent.status,
    enabled: agent.enabled,
    isPredefined: false,
  }));

  // Combine both types
  const allAgents = [...predefinedAgents, ...formattedCustomAgents];

  routeLogger.info(`Fetched ${allAgents.length} AI agents (${predefinedAgents.length} predefined, ${customAgents.length} custom)`);
  res.json({ data: allAgents });
}));

/**
 * GET /api/ai-agents/:id
 * Get specific agent configuration and status
 */
aiAgentsRouter.get('/:id', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as Request).params;
  
  routeLogger.debug(`Fetching AI agent: ${id}`);

  if (!id || typeof id !== 'string') {
    throw new ValidationError('Invalid agent ID');
  }

  // Check if it's a predefined agent
  const isPredefined = Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id);
  
  if (isPredefined) {
    const config = getAgentConfig(id as AgentId);
    const status = getAgentStatus(id as AgentId);
    const context = loadAgentContext(id as AgentId);

    routeLogger.info(`Fetched predefined AI agent: ${id}`);
    res.json({
      data: {
        ...config,
        ...status,
        context,
        isPredefined: true,
      },
    });
  } else {
    // Check if it's a custom agent
    const customAgent = await prisma.aIAgent.findUnique({
      where: { id },
    });

    if (!customAgent) {
      throw new NotFoundError('AI Agent', id);
    }

    routeLogger.info(`Fetched custom AI agent: ${id}`);
    res.json({
      data: {
        id: customAgent.id,
        name: customAgent.name,
        description: customAgent.description,
        model: customAgent.model || customAgent.defaultModel,
        defaultModel: customAgent.defaultModel || customAgent.model,
        status: customAgent.status,
        enabled: customAgent.enabled,
        context: customAgent.context,
        isPredefined: false,
      },
    });
  }
}));

/**
 * PUT /api/ai-agents/:id/context
 * Update agent context (admin only)
 */
aiAgentsRouter.put('/:id/context', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as Request).params;
  const { context } = (req as Request).body;
  
  routeLogger.debug(`Updating context for AI agent: ${id}`);

  if (!id || typeof id !== 'string') {
    throw new ValidationError('Invalid agent ID');
  }

  if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
    throw new NotFoundError('AI Agent', id);
  }

  if (!context || typeof context !== 'string') {
    throw new ValidationError('Context is required and must be a string');
  }

  // Sanitize context (limit to reasonable size)
  const sanitizedContext = sanitizeString(context, 50000); // 50KB max

  saveAgentContext(id as AgentId, sanitizedContext);

  routeLogger.info(`Updated context for AI agent: ${id}`);
  res.json({
    data: {
      id,
      context: sanitizedContext,
    },
    message: 'Agent context updated successfully',
  });
}));

/**
 * GET /api/ai-agents/:id/status
 * Get agent status
 */
aiAgentsRouter.get('/:id/status', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as Request).params;
  
  routeLogger.debug(`Fetching status for AI agent: ${id}`);

  if (!id || typeof id !== 'string') {
    throw new ValidationError('Invalid agent ID');
  }

  if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
    throw new NotFoundError('AI Agent', id);
  }

  const status = getAgentStatus(id as AgentId);

  routeLogger.info(`Fetched status for AI agent: ${id}`);
  res.json({ data: status });
}));

/**
 * POST /api/ai-agents/:id/test
 * Test an agent with a sample request (admin only)
 */
aiAgentsRouter.post('/:id/test', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as Request).params;
    const { messages, model, temperature, maxTokens } = (req as Request).body;

    if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Agent ${id} not found`,
        },
      });
    }

    if (!isAgentEnabled(id as AgentId)) {
      return res.status(400).json({
        error: {
          code: 'NOT_CONFIGURED',
          message: `Agent ${id} is not configured. API key required.`,
        },
      });
    }

    // Check if this is the voice-transcription agent (whisper-1 model)
    const agentConfig = getAgentConfig(id as AgentId);
    const agentModel = model || agentConfig.defaultModel;
    
    if (agentModel === 'whisper-1' || id === 'voice-transcription') {
      return res.status(400).json({
        error: {
          code: 'INVALID_MODEL',
          message: 'Voice transcription (whisper-1) is an audio transcription model and cannot be tested through the chat completions endpoint. Use the voice transcription service directly with audio files.',
        },
      });
    }

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Messages array is required',
        },
      });
    }

    const result = await executeAgentTask({
      agentId: id as AgentId,
      messages,
      customModel: model,
      customTemperature: temperature,
      customMaxTokens: maxTokens,
    });

    res.json({
      data: {
        result,
      },
      message: 'Agent test completed successfully',
    });
  } catch (error: any) {
    console.error('Error testing agent:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to test agent',
      },
    });
  }
});

/**
 * POST /api/ai-agents/:id/test/stream
 * Test an agent with streaming response (admin only)
 */
aiAgentsRouter.post('/:id/test/stream', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as Request).params;
    const { messages, model, temperature, maxTokens } = (req as Request).body;

    if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Agent ${id} not found`,
        },
      });
    }

    if (!isAgentEnabled(id as AgentId)) {
      return res.status(400).json({
        error: {
          code: 'NOT_CONFIGURED',
          message: `Agent ${id} is not configured. API key required.`,
        },
      });
    }

    // Check if this is the voice-transcription agent (whisper-1 model)
    const agentConfig = getAgentConfig(id as AgentId);
    const agentModel = model || agentConfig.defaultModel;
    
    if (agentModel === 'whisper-1' || id === 'voice-transcription') {
      return res.status(400).json({
        error: {
          code: 'INVALID_MODEL',
          message: 'Voice transcription (whisper-1) is an audio transcription model and cannot be tested through the chat completions endpoint. Use the voice transcription service directly with audio files.',
        },
      });
    }

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Messages array is required',
        },
      });
    }

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    try {
      // Stream the agent response
      for await (const chunk of executeAgentTaskStream({
        agentId: id as AgentId,
        messages,
        customModel: model,
        customTemperature: temperature,
        customMaxTokens: maxTokens,
      })) {
        // Send chunk to client
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      }

      // Send completion event
      res.write(`data: ${JSON.stringify({ type: 'complete' })}\n\n`);
      res.end();
    } catch (streamError: any) {
      console.error('Error streaming agent test:', streamError);
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: streamError.message || 'Failed to stream response' 
      })}\n\n`);
      res.end();
    }
  } catch (error: any) {
    console.error('Error in agent test stream:', error);
    if (!res.headersSent) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message || 'Failed to test agent',
        },
      });
    } else {
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: error.message || 'Failed to test agent' 
      })}\n\n`);
      res.end();
    }
  }
});

/**
 * POST /api/ai-agents
 * Create a new custom AI agent
 */
aiAgentsRouter.post('/', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { name, description, model, defaultModel, status, enabled, context, maxTokens, temperature, apiKeyEnvVar } = req.body;
  
  routeLogger.debug('Creating custom AI agent', { name });

  if (!name) {
    throw new ValidationError('name is required');
  }

  // Sanitize inputs
  const sanitizedName = sanitizeString(name, 255);
  const sanitizedDescription = description ? sanitizeString(description, 2000) : null;
  const sanitizedModel = model || defaultModel ? sanitizeString((model || defaultModel) as string, 100) : null;
  const sanitizedStatus = status ? sanitizeString(status, 50) : 'active';
  const sanitizedApiKeyEnvVar = apiKeyEnvVar ? sanitizeString(apiKeyEnvVar, 100) : null;
  const sanitizedContext = context ? sanitizeString(context, 50000) : null;

  // Validate status
  if (!['active', 'inactive', 'error'].includes(sanitizedStatus)) {
    throw new ValidationError('status must be "active", "inactive", or "error"');
  }

  // Validate temperature if provided
  let temperatureValue: number | null = null;
  if (temperature !== undefined) {
    temperatureValue = parseFloat(temperature);
    if (isNaN(temperatureValue) || temperatureValue < 0 || temperatureValue > 2) {
      throw new ValidationError('temperature must be between 0 and 2');
    }
  }

  // Validate maxTokens if provided
  let maxTokensValue: number | null = null;
  if (maxTokens !== undefined) {
    maxTokensValue = parseInt(maxTokens);
    if (isNaN(maxTokensValue) || maxTokensValue < 1) {
      throw new ValidationError('maxTokens must be a positive integer');
    }
  }

  const agent = await prisma.aIAgent.create({
    data: {
      name: sanitizedName,
      description: sanitizedDescription,
      model: sanitizedModel,
      defaultModel: sanitizedModel,
      status: sanitizedStatus,
      enabled: enabled !== undefined ? Boolean(enabled) : true,
      context: sanitizedContext,
      maxTokens: maxTokensValue,
      temperature: temperatureValue ? temperatureValue : null,
      apiKeyEnvVar: sanitizedApiKeyEnvVar,
    },
  });

  routeLogger.info('Custom AI agent created', { agentId: agent.id });
  res.status(201).json({
    data: {
      id: agent.id,
      name: agent.name,
      description: agent.description,
      model: agent.model || agent.defaultModel,
      defaultModel: agent.defaultModel || agent.model,
      status: agent.status,
      enabled: agent.enabled,
      isPredefined: false,
    },
    message: 'AI agent created successfully',
  });
}));

/**
 * PUT /api/ai-agents/:id
 * Update an AI agent (custom agents only, predefined agents use /context endpoint)
 */
aiAgentsRouter.put('/:id', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as Request).params;
  const { name, description, model, defaultModel, status, enabled, context, maxTokens, temperature, apiKeyEnvVar } = req.body;
  
  routeLogger.debug(`Updating AI agent: ${id}`);

  if (!id || typeof id !== 'string') {
    throw new ValidationError('Invalid agent ID');
  }

  // Check if it's a predefined agent
  const isPredefined = Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id);
  
  if (isPredefined) {
    throw new ValidationError('Predefined agents cannot be updated via this endpoint. Use /api/ai-agents/:id/context to update context.');
  }

  // Check if custom agent exists
  const existingAgent = await prisma.aIAgent.findUnique({
    where: { id },
  });

  if (!existingAgent) {
    throw new NotFoundError('AI Agent', id);
  }

  // Build update data
  const updateData: any = {};

  if (name !== undefined) {
    updateData.name = sanitizeString(name, 255);
  }
  if (description !== undefined) {
    updateData.description = description ? sanitizeString(description, 2000) : null;
  }
  if (model !== undefined || defaultModel !== undefined) {
    const modelValue = model || defaultModel;
    updateData.model = modelValue ? sanitizeString(modelValue as string, 100) : null;
    updateData.defaultModel = modelValue ? sanitizeString(modelValue as string, 100) : null;
  }
  if (status !== undefined) {
    const sanitizedStatus = sanitizeString(status, 50);
    if (!['active', 'inactive', 'error'].includes(sanitizedStatus)) {
      throw new ValidationError('status must be "active", "inactive", or "error"');
    }
    updateData.status = sanitizedStatus;
  }
  if (enabled !== undefined) {
    updateData.enabled = Boolean(enabled);
  }
  if (context !== undefined) {
    updateData.context = context ? sanitizeString(context, 50000) : null;
  }
  if (maxTokens !== undefined) {
    if (maxTokens === null) {
      updateData.maxTokens = null;
    } else {
      const maxTokensValue = parseInt(maxTokens);
      if (isNaN(maxTokensValue) || maxTokensValue < 1) {
        throw new ValidationError('maxTokens must be a positive integer or null');
      }
      updateData.maxTokens = maxTokensValue;
    }
  }
  if (temperature !== undefined) {
    if (temperature === null) {
      updateData.temperature = null;
    } else {
      const temperatureValue = parseFloat(temperature);
      if (isNaN(temperatureValue) || temperatureValue < 0 || temperatureValue > 2) {
        throw new ValidationError('temperature must be between 0 and 2 or null');
      }
      updateData.temperature = temperatureValue;
    }
  }
  if (apiKeyEnvVar !== undefined) {
    updateData.apiKeyEnvVar = apiKeyEnvVar ? sanitizeString(apiKeyEnvVar, 100) : null;
  }

  const updatedAgent = await prisma.aIAgent.update({
    where: { id },
    data: updateData,
  });

  routeLogger.info('Custom AI agent updated', { agentId: id });
  res.json({
    data: {
      id: updatedAgent.id,
      name: updatedAgent.name,
      description: updatedAgent.description,
      model: updatedAgent.model || updatedAgent.defaultModel,
      defaultModel: updatedAgent.defaultModel || updatedAgent.model,
      status: updatedAgent.status,
      enabled: updatedAgent.enabled,
      isPredefined: false,
    },
    message: 'AI agent updated successfully',
  });
}));

/**
 * DELETE /api/ai-agents/:id
 * Delete a custom AI agent (predefined agents cannot be deleted)
 */
aiAgentsRouter.delete('/:id', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { id } = (req as Request).params;
  
  routeLogger.debug(`Deleting AI agent: ${id}`);

  if (!id || typeof id !== 'string') {
    throw new ValidationError('Invalid agent ID');
  }

  // Check if it's a predefined agent
  const isPredefined = Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id);
  
  if (isPredefined) {
    throw new ValidationError('Predefined agents cannot be deleted');
  }

  // Check if custom agent exists
  const existingAgent = await prisma.aIAgent.findUnique({
    where: { id },
  });

  if (!existingAgent) {
    throw new NotFoundError('AI Agent', id);
  }

  await prisma.aIAgent.delete({
    where: { id },
  });

  routeLogger.info('Custom AI agent deleted', { agentId: id });
  res.json({
    message: 'AI agent deleted successfully',
  });
}));

