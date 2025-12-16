/**
 * Master AI Routes
 * Chat interface for the master AI coordinator with streaming support
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { masterAIService, MasterAIMessage, AgentCommand } from '../services/masterAIService';
import { executeAgentTaskStream, getAllAgentStatuses } from '../services/aiAgentService';
import { getAgentConfig } from '../config/aiAgents';
import { databaseQueryService } from '../services/databaseQueryService';

export const masterAIRouter = Router();

console.log('[Master AI Router] Initializing router...');
console.log('[Master AI Router] Router object:', typeof masterAIRouter);
console.log('[Master AI Router] Router methods:', Object.keys(masterAIRouter));

// Test route to verify router is working (no auth required for testing)
masterAIRouter.get('/test', (req: Request, res: Response) => {
  console.log('[Master AI] Test route hit!');
  res.json({ success: true, message: 'Master AI router is working', path: req.path, url: req.url });
});

// Health check route (no auth required)
masterAIRouter.get('/health', (req: Request, res: Response) => {
  res.json({ success: true, status: 'ok', routes: ['/chat', '/chat/stream', '/execute-command', '/execute-command/stream'] });
});

/**
 * POST /api/master-ai/chat
 * Send a chat message to the master AI (non-streaming)
 */
masterAIRouter.post('/chat', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { messages, availableAgents } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'Messages array is required' },
      });
    }

    const result = await masterAIService.processChatMessage(
      messages as MasterAIMessage[],
      availableAgents
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error in master AI chat:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to process chat message' },
    });
  }
});

/**
 * POST /api/master-ai/chat/stream
 * Send a chat message to the master AI with streaming response
 */
masterAIRouter.post('/chat/stream', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    console.log('[Master AI] Received chat/stream request');
    console.log('[Master AI] Request path:', req.path);
    console.log('[Master AI] Request url:', req.url);
    console.log('[Master AI] Request method:', req.method);
    const { messages, availableAgents } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      console.log('[Master AI] Invalid request: messages array missing or empty');
      return res.status(400).json({
        success: false,
        error: { message: 'Messages array is required' },
      });
    }
    
    console.log('[Master AI] Processing', messages.length, 'messages');

    // Set headers for SSE (Server-Sent Events)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    // Get available agents
    let agentList = availableAgents || [];
    if (agentList.length === 0) {
      const { getAllAgentStatuses } = await import('../services/aiAgentService');
      const allAgents = getAllAgentStatuses();
      agentList = allAgents
        .filter(a => a.configured && a.enabled)
        .map(a => a.id);
    }

    // Use master-ai agent as the master coordinator
    const masterAgentId = 'master-ai';
    
    // Get database stats for context
    const dbStats = await databaseQueryService.getDatabaseStats();
    const statsText = dbStats.success 
      ? `\nCurrent Database Statistics:
- Parts/Materials: ${dbStats.data?.parts || 0}
- Jobs: ${dbStats.data?.jobs || 0}
- Customers: ${dbStats.data?.customers || 0}
- Employees: ${dbStats.data?.employees || 0}`
      : '';

    // Build system prompt for master AI
    const systemPrompt = `You are the Master AI Assistant for The Service Department. You coordinate with specialized AI agents to help users.

Available specialized agents:
${agentList.map(id => {
  const config = getAgentConfig(id);
  return `- ${id}: ${config?.description || 'Specialized agent'}`;
}).join('\n')}

DATABASE ACCESS:
You have full read access to the database. When users ask about data in the system, you can query:
- Parts/Materials: Use [QUERY:parts] with optional filters (search, category, isCommon, isTruckStock)
- Jobs: Use [QUERY:jobs] with optional filters (search, status, customerId)
- Customers: Use [QUERY:customers] with optional filters (search)
- Employees: Use [QUERY:employees] with optional filters (search, isActive)
- Statistics: Use [QUERY:stats] to get overall database statistics

Query format: [QUERY:table] [FILTERS:json]
Example: [QUERY:parts] [FILTERS:{"search":"wire","limit":10}]
Example: [QUERY:stats] to get counts of all entities

Your capabilities:
1. Answer general questions about the system
2. Query the database to answer questions about data (parts, jobs, customers, employees)
3. Coordinate with specialized agents when needed
4. Understand user intent and route to appropriate agents
5. Provide helpful responses about jobs, customers, invoices, employees, etc.
6. Help with navigation and app features

When a user asks something that requires a specialized agent:
- Use the format: [AGENT:agent-id] [COMMAND:task description]
- Example: [AGENT:job-interpretation] [COMMAND:Analyze this job description and extract materials needed]

For general questions, respond directly. For specialized tasks, coordinate with agents.
For questions about data in the system, use database queries to provide accurate information.${statsText}

Always be helpful, concise, and professional.`;

    try {
      // Stream the response
      // Note: executeAgentTaskStream will add the master-ai context as a system message
      // So we combine the master AI prompt with the user messages, and the master-ai context will be prepended
      let fullResponse = '';
      
      // Filter out system messages from user messages (we'll add our own)
      // Keep only user and assistant messages
      const userMessages = messages
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));
      
      // Note: executeAgentTaskStream will prepend the master-ai context as a system message
      // Then we add our master AI system prompt, then user messages
      // Final structure: [master-ai context (system), master AI prompt (system), ...user messages]
      for await (const chunk of executeAgentTaskStream({
        agentId: masterAgentId,
        messages: [
          { role: 'system', content: systemPrompt },
          ...userMessages,
        ],
      })) {
        fullResponse += chunk;
        // Send chunk to client
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      }

      // Parse response for agent commands
      const agentCommands = masterAIService['parseAgentCommands'](fullResponse);
      const cleanResponse = masterAIService['removeAgentCommands'](fullResponse);

      // Send completion event
      res.write(`data: ${JSON.stringify({ 
        type: 'complete', 
        response: cleanResponse,
        commands: agentCommands.length > 0 ? agentCommands : undefined,
      })}\n\n`);

      res.end();
    } catch (streamError: any) {
      console.error('Error streaming master AI response:', streamError);
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: streamError.message || 'Failed to stream response' 
      })}\n\n`);
      res.end();
    }
  } catch (error: any) {
    console.error('Error in master AI chat stream:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: { message: error.message || 'Failed to process chat message' },
      });
    } else {
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: error.message || 'Failed to process chat message' 
      })}\n\n`);
      res.end();
    }
  }
});

/**
 * POST /api/master-ai/execute-command
 * Execute a command with a specific agent (non-streaming)
 */
masterAIRouter.post('/execute-command', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { agentId, task, context } = req.body;

    if (!agentId || !task) {
      return res.status(400).json({
        success: false,
        error: { message: 'agentId and task are required' },
      });
    }

    const result = await masterAIService.executeAgentCommand({
      agentId,
      task,
      context,
    });

    res.json({
      success: true,
      data: { result },
    });
  } catch (error: any) {
    console.error('Error executing agent command:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to execute agent command' },
    });
  }
});

/**
 * POST /api/master-ai/execute-command/stream
 * Execute a command with a specific agent with streaming response
 */
masterAIRouter.post('/execute-command/stream', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { agentId, task, context } = req.body;

    if (!agentId || !task) {
      return res.status(400).json({
        success: false,
        error: { message: 'agentId and task are required' },
      });
    }

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    try {
      let fullResult = '';
      
      // Stream the agent response
      for await (const chunk of executeAgentTaskStream({
        agentId: agentId,
        messages: [
          {
            role: 'system',
            content: `You are the ${agentId} specialized agent. ${context || ''}`,
          },
          {
            role: 'user',
            content: task,
          },
        ],
      })) {
        fullResult += chunk;
        // Send chunk to client
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      }

      // Send completion event
      res.write(`data: ${JSON.stringify({ type: 'complete', result: fullResult })}\n\n`);
      res.end();
    } catch (streamError: any) {
      console.error('Error streaming agent command:', streamError);
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: streamError.message || 'Failed to stream response' 
      })}\n\n`);
      res.end();
    }
  } catch (error: any) {
    console.error('Error in agent command stream:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: { message: error.message || 'Failed to execute agent command' },
      });
    } else {
      res.write(`data: ${JSON.stringify({ 
        type: 'error', 
        message: error.message || 'Failed to execute agent command' 
      })}\n\n`);
      res.end();
    }
  }
});

/**
 * POST /api/master-ai/query
 * Query the database (for use by master AI when processing queries)
 */
masterAIRouter.post('/query', authenticateApiKey, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table, filters } = req.body;

    if (!table) {
      return res.status(400).json({
        success: false,
        error: { message: 'Table name is required' },
      });
    }

    let result;
    switch (table.toLowerCase()) {
      case 'parts':
        result = await databaseQueryService.queryParts(filters);
        break;
      case 'jobs':
        result = await databaseQueryService.queryJobs(filters);
        break;
      case 'customers':
        result = await databaseQueryService.queryCustomers(filters);
        break;
      case 'employees':
        result = await databaseQueryService.queryEmployees(filters);
        break;
      case 'stats':
        result = await databaseQueryService.getDatabaseStats();
        break;
      default:
        return res.status(400).json({
          success: false,
          error: { message: `Unknown table: ${table}. Available: parts, jobs, customers, employees, stats` },
        });
    }

    res.json({
      success: result.success,
      data: result.data,
      count: result.count,
      error: result.error,
    });
  } catch (error: any) {
    console.error('Error in database query:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to query database' },
    });
  }
});

