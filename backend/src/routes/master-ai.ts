/**
 * Master AI Routes
 * Chat interface for the master AI coordinator with streaming support
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { masterAIService, MasterAIMessage, AgentCommand } from '../services/masterAIService';
import { conversationHistoryService } from '../services/conversationHistoryService';
import { executeAgentTaskStream, getAllAgentStatuses } from '../services/aiAgentService';
import { getAgentConfig, AgentId } from '../config/aiAgents';
import { databaseQueryService } from '../services/databaseQueryService';
import { sanitizeString, validateId } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

export const masterAIRouter = Router();
const routeLogger = logger.withContext('MasterAIRoute');

// Debug logging for router initialization (useful for SSE debugging)
routeLogger.debug('Master AI Router initialized', {
  routerType: typeof masterAIRouter,
  methods: Object.keys(masterAIRouter),
});

// Test route to verify router is working (no auth required for testing)
masterAIRouter.get('/test', (req: Request, res: Response) => {
  routeLogger.debug('Test route hit', { path: req.path, url: req.url });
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
masterAIRouter.post('/chat', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { messages, availableAgents, conversationId, sessionId } = (req as any).body;
  
  routeLogger.debug('Processing master AI chat', { messageCount: messages?.length, conversationId, sessionId });

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    throw new ValidationError('Messages array is required and must not be empty');
  }

  // Validate messages structure
  for (const msg of messages) {
    if (!msg.role || !msg.content) {
      throw new ValidationError('Each message must have role and content');
    }
    if (typeof msg.content !== 'string') {
      throw new ValidationError('Message content must be a string');
    }
    // Sanitize message content
    if (msg.content.length > 10000) {
      throw new ValidationError('Message content exceeds maximum length of 10000 characters');
    }
  }

  // Sanitize availableAgents if provided
  let sanitizedAgents = undefined;
  if (availableAgents) {
    if (!Array.isArray(availableAgents)) {
      throw new ValidationError('availableAgents must be an array');
    }
    sanitizedAgents = availableAgents
      .filter(id => typeof id === 'string')
      .map(id => sanitizeString(id, 100));
  }

  const userId = (req as any).user?.id || (req as any).apiKey?.userId;
  const result = await masterAIService.processChatMessage(
    messages as MasterAIMessage[],
    sanitizedAgents,
    conversationId,
    userId,
    sessionId
  );

  routeLogger.info('Master AI chat processed successfully', { conversationId: result.conversationId });
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/master-ai/chat/stream
 * Send a chat message to the master AI with streaming response
 */
masterAIRouter.post('/chat/stream', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // Debug logging for SSE streaming (kept for debugging purposes)
  routeLogger.debug('Received chat/stream request', {
    path: (req as any).path,
    url: (req as any).url,
    method: (req as any).method,
  });

  const { messages, availableAgents } = (req as any).body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    routeLogger.warn('Invalid chat/stream request: messages array missing or empty');
    throw new ValidationError('Messages array is required and must not be empty');
  }

  // Validate messages structure
  for (const msg of messages) {
    if (!msg.role || !msg.content) {
      throw new ValidationError('Each message must have role and content');
    }
    if (typeof msg.content !== 'string') {
      throw new ValidationError('Message content must be a string');
    }
    // Sanitize message content
    if (msg.content.length > 10000) {
      throw new ValidationError('Message content exceeds maximum length of 10000 characters');
    }
  }

  routeLogger.debug('Processing chat/stream', { messageCount: messages.length });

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

  // Sanitize agent IDs
  agentList = agentList
    .filter((id: any) => typeof id === 'string')
    .map((id: any) => sanitizeString(id, 100));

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
${agentList.map((id: any) => {
  const config = getAgentConfig(id as AgentId);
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

  // Set headers for SSE (Server-Sent Events)
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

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

    routeLogger.info('Master AI chat stream completed successfully');
    res.end();
  } catch (streamError: any) {
    routeLogger.error('Error streaming master AI response', streamError instanceof Error ? streamError : new Error(String(streamError)));
    res.write(`data: ${JSON.stringify({ 
      type: 'error', 
      message: streamError.message || 'Failed to stream response' 
    })}\n\n`);
    res.end();
  }
}));

/**
 * POST /api/master-ai/execute-command
 * Execute a command with a specific agent (non-streaming)
 */
masterAIRouter.post('/execute-command', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { agentId, task, context } = (req as any).body;
  
  routeLogger.debug('Executing agent command', { agentId });

  if (!agentId || !task) {
    throw new ValidationError('agentId and task are required');
  }

  // Validate and sanitize inputs
  const sanitizedAgentId = sanitizeString(agentId, 100);
  const sanitizedTask = sanitizeString(task, 5000);
  const sanitizedContext = context ? sanitizeString(context, 2000) : undefined;

  // Validate agentId is a valid AgentId
  const validAgentIds: AgentId[] = ['job-interpretation', 'image-analysis', 'ocr', 'business-card', 'voice-transcription', 'email-ai', 'master-ai', 'bookkeeping', 'tax-management', 'compliance-scanner', 'legal-aid'];
  if (!validAgentIds.includes(sanitizedAgentId as AgentId)) {
    throw new ValidationError(`Invalid agentId: ${sanitizedAgentId}. Valid agents: ${validAgentIds.join(', ')}`);
  }

  const result = await masterAIService.executeAgentCommand({
    agentId: sanitizedAgentId as AgentId,
    task: sanitizedTask,
    context: sanitizedContext,
  });

  routeLogger.info('Agent command executed successfully', { agentId: sanitizedAgentId });
  res.json({
    success: true,
    data: { result },
  });
}));

/**
 * POST /api/master-ai/execute-command/stream
 * Execute a command with a specific agent with streaming response
 */
masterAIRouter.post('/execute-command/stream', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { agentId, task, context } = (req as any).body;
  
  routeLogger.debug('Executing agent command stream', { agentId });

  if (!agentId || !task) {
    throw new ValidationError('agentId and task are required');
  }

  // Validate and sanitize inputs
  const sanitizedAgentId = sanitizeString(agentId, 100);
  const sanitizedTask = sanitizeString(task, 5000);
  const sanitizedContext = context ? sanitizeString(context, 2000) : undefined;

  // Validate agentId is a valid AgentId
  const validAgentIds: AgentId[] = ['job-interpretation', 'image-analysis', 'ocr', 'business-card', 'voice-transcription', 'email-ai', 'master-ai', 'bookkeeping', 'tax-management', 'compliance-scanner', 'legal-aid'];
  if (!validAgentIds.includes(sanitizedAgentId as AgentId)) {
    throw new ValidationError(`Invalid agentId: ${sanitizedAgentId}. Valid agents: ${validAgentIds.join(', ')}`);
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
      agentId: sanitizedAgentId as AgentId,
      messages: [
        {
          role: 'system',
          content: `You are the ${sanitizedAgentId} specialized agent. ${sanitizedContext || ''}`,
        },
        {
          role: 'user',
          content: sanitizedTask,
        },
      ],
    })) {
      fullResult += chunk;
      // Send chunk to client
      res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
    }

    // Send completion event
    res.write(`data: ${JSON.stringify({ type: 'complete', result: fullResult })}\n\n`);
    routeLogger.info('Agent command stream completed successfully', { agentId: sanitizedAgentId });
    res.end();
  } catch (streamError: any) {
    routeLogger.error('Error streaming agent command', streamError instanceof Error ? streamError : new Error(String(streamError)));
    res.write(`data: ${JSON.stringify({ 
      type: 'error', 
      message: streamError.message || 'Failed to stream response' 
    })}\n\n`);
    res.end();
  }
}));

/**
 * POST /api/master-ai/query
 * Query the database (for use by master AI when processing queries)
 */
masterAIRouter.post('/query', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { table, filters } = (req as any).body;
  
  routeLogger.debug('Database query requested', { table });

  if (!table) {
    throw new ValidationError('Table name is required');
  }

  // Validate and sanitize table name
  const sanitizedTable = sanitizeString(table, 50).toLowerCase();
  const validTables = ['parts', 'jobs', 'customers', 'employees', 'stats'];
  
  if (!validTables.includes(sanitizedTable)) {
    throw new ValidationError(`Unknown table: ${sanitizedTable}. Available: ${validTables.join(', ')}`);
  }

  // Validate filters if provided
  if (filters && typeof filters !== 'object') {
    throw new ValidationError('Filters must be an object');
  }

  let result;
  switch (sanitizedTable) {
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
      // This should never happen due to validation above, but TypeScript needs it
      throw new ValidationError(`Unknown table: ${sanitizedTable}`);
  }

  routeLogger.info('Database query completed successfully', { table: sanitizedTable });
  res.json({
    success: result.success,
    data: result.data,
    count: result.count,
    error: result.error,
  });
}));

/**
 * Conversation Management Routes
 */

/**
 * POST /api/master-ai/conversations
 * Create a new conversation
 */
masterAIRouter.post('/conversations', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { title, sessionId } = (req as any).body;
  const userId = (req as any).user?.id || (req as any).apiKey?.userId;

  const conversation = await conversationHistoryService.createConversation(userId, sessionId, title);

  routeLogger.info('Created conversation', { conversationId: conversation.id, userId });
  res.json({
    success: true,
    data: conversation,
  });
}));

/**
 * GET /api/master-ai/conversations
 * Get conversations for user or session
 */
masterAIRouter.get('/conversations', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId, limit } = (req as any).query;
  const userId = (req as any).user?.id || (req as any).apiKey?.userId;

  const conversations = await conversationHistoryService.getConversations(
    userId,
    sessionId as string,
    limit ? parseInt(limit as string) : 20
  );

  routeLogger.debug('Retrieved conversations', { count: conversations.length, userId, sessionId });
  res.json({
    success: true,
    data: conversations,
  });
}));

/**
 * GET /api/master-ai/conversations/:conversationId
 * Get a specific conversation
 */
masterAIRouter.get('/conversations/:conversationId', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = (req as any).params;

  if (!validateId(conversationId)) {
    throw new ValidationError('Invalid conversationId format');
  }

  const conversation = await conversationHistoryService.getConversation(conversationId);

  if (!conversation) {
    throw new ValidationError('Conversation not found');
  }

  routeLogger.debug('Retrieved conversation', { conversationId });
  res.json({
    success: true,
    data: conversation,
  });
}));

/**
 * PATCH /api/master-ai/conversations/:conversationId
 * Update conversation title
 */
masterAIRouter.patch('/conversations/:conversationId', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = (req as any).params;
  const { title } = (req as any).body;

  if (!validateId(conversationId)) {
    throw new ValidationError('Invalid conversationId format');
  }

  if (!title || typeof title !== 'string') {
    throw new ValidationError('Title is required and must be a string');
  }

  await conversationHistoryService.updateConversationTitle(conversationId, sanitizeString(title, 200));

  routeLogger.info('Updated conversation title', { conversationId, title });
  res.json({
    success: true,
    message: 'Conversation title updated',
  });
}));

/**
 * DELETE /api/master-ai/conversations/:conversationId
 * Delete a conversation
 */
masterAIRouter.delete('/conversations/:conversationId', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = (req as any).params;

  if (!validateId(conversationId)) {
    throw new ValidationError('Invalid conversationId format');
  }

  await conversationHistoryService.deleteConversation(conversationId);

  routeLogger.info('Deleted conversation', { conversationId });
  res.json({
    success: true,
    message: 'Conversation deleted',
  });
}));

/**
 * GET /api/master-ai/conversations/:conversationId/summary
 * Get conversation summary
 */
masterAIRouter.get('/conversations/:conversationId/summary', authenticateApiKey, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = (req as any).params;

  if (!validateId(conversationId)) {
    throw new ValidationError('Invalid conversationId format');
  }

  const summary = await conversationHistoryService.getConversationSummary(conversationId);

  routeLogger.debug('Retrieved conversation summary', { conversationId });
  res.json({
    success: true,
    data: summary,
  });
}));

