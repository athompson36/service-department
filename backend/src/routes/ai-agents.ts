/**
 * AI Agents Routes
 * 
 * Manages AI agent configurations, contexts, and settings
 */

import { Router, Request, Response, NextFunction } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import {
  getAllAgentConfigs,
  getAgentConfig,
  loadAgentContext,
  saveAgentContext,
  AgentId,
  AI_AGENTS,
} from '../config/aiAgents';
import { executeAgentTask, isAgentEnabled, getAgentStatus, getAllAgentStatuses } from '../services/aiAgentService';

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

// All routes require authentication
aiAgentsRouter.use(authenticateApiKey);

/**
 * GET /api/ai-agents
 * List all AI agents with their configurations
 */
aiAgentsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const configs = getAllAgentConfigs();
    const statuses = getAllAgentStatuses();

    // Merge configs with statuses
    const agents = configs.map(config => {
      const status = statuses.find((s: { id: string }) => s.id === config.id);
      return {
        ...config,
        configured: status?.configured || false,
        contextLoaded: status?.contextLoaded || false,
      };
    });

    res.json({ data: agents });
  } catch (error: any) {
    console.error('Error fetching AI agents:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch AI agents',
      },
    });
  }
});

/**
 * GET /api/ai-agents/:id
 * Get specific agent configuration and status
 */
aiAgentsRouter.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Agent ${id} not found`,
        },
      });
    }

    const config = getAgentConfig(id as AgentId);
    const status = getAgentStatus(id as AgentId);
    const context = loadAgentContext(id as AgentId);

    res.json({
      data: {
        ...config,
        ...status,
        context,
      },
    });
  } catch (error: any) {
    console.error('Error fetching AI agent:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch AI agent',
      },
    });
  }
});

/**
 * PUT /api/ai-agents/:id/context
 * Update agent context (admin only)
 */
aiAgentsRouter.put('/:id/context', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { context } = req.body;

    if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Agent ${id} not found`,
        },
      });
    }

    if (!context || typeof context !== 'string') {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Context is required and must be a string',
        },
      });
    }

    saveAgentContext(id as AgentId, context);

    res.json({
      data: {
        id,
        context,
      },
      message: 'Agent context updated successfully',
    });
  } catch (error: any) {
    console.error('Error updating agent context:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to update agent context',
      },
    });
  }
});

/**
 * GET /api/ai-agents/:id/status
 * Get agent status
 */
aiAgentsRouter.get('/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!Object.values(AI_AGENTS).some((agent: { id: string }) => agent.id === id)) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Agent ${id} not found`,
        },
      });
    }

    const status = getAgentStatus(id as AgentId);

    res.json({ data: status });
  } catch (error: any) {
    console.error('Error fetching agent status:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch agent status',
      },
    });
  }
});

/**
 * POST /api/ai-agents/:id/test
 * Test an agent with a sample request (admin only)
 */
aiAgentsRouter.post('/:id/test', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { messages, model, temperature, maxTokens } = req.body;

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
    const { id } = req.params;
    const { messages, model, temperature, maxTokens } = req.body;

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

