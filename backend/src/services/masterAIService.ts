/**
 * Master AI Service
 * Coordinates with specialized AI agents to handle complex queries
 */

import { executeAgentTask, isAgentEnabled, getAllAgentStatuses } from './aiAgentService';
import { getAgentConfig } from '../config/aiAgents';
import { databaseQueryService } from './databaseQueryService';
import { conversationHistoryService, ConversationMessage } from './conversationHistoryService';
import { logger } from '../utils/logger';

const log = logger.withContext('MasterAIService');

export interface MasterAIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AgentCommand {
  agentId: string;
  task: string;
  context?: any;
}

/**
 * Master AI that can coordinate with other agents
 */
export class MasterAIService {
  /**
   * Process a chat message and determine which agent(s) to use
   * Supports conversation history and context persistence
   */
  async processChatMessage(
    messages: MasterAIMessage[],
    availableAgents: string[] = [],
    conversationId?: string,
    userId?: string,
    sessionId?: string
  ): Promise<{ 
    response: string; 
    agentUsed?: string; 
    commands?: AgentCommand[];
    conversationId?: string;
  }> {
    try {
      // Get or create conversation
      let conversation = conversationId 
        ? await conversationHistoryService.getConversation(conversationId)
        : null;

      if (!conversation) {
        conversation = await conversationHistoryService.createConversation(userId, sessionId);
        log.debug('Created new conversation', { conversationId: conversation.id });
      }

      // Get conversation history for context
      const historyMessages = await conversationHistoryService.getConversationContext(
        conversation.id,
        10 // Last 10 messages for context
      );

      // Get available agents if not provided
      if (availableAgents.length === 0) {
        const allAgents = await getAllAgentStatuses();
        availableAgents = allAgents
          .filter(a => a.configured && a.enabled)
          .map(a => a.id);
      }

      // Use master-ai agent as the master coordinator (GPT-4o)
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

      // Build conversation context summary
      const conversationContext = historyMessages.length > 0
        ? `\n\nCONVERSATION HISTORY (for context):
${historyMessages.slice(-5).map(m => `${m.role}: ${m.content.substring(0, 100)}${m.content.length > 100 ? '...' : ''}`).join('\n')}`
        : '';

      // Build system prompt for master AI
      const systemPrompt = `You are the Master AI Assistant for The Service Department. You coordinate with specialized AI agents to help users.

Available specialized agents:
${availableAgents.map((id: any) => {
  const config = getAgentConfig(id as any);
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
7. Remember previous conversation context and maintain continuity

When a user asks something that requires a specialized agent:
- Use the format: [AGENT:agent-id] [COMMAND:task description]
- Example: [AGENT:job-interpretation] [COMMAND:Analyze this job description and extract materials needed]

For general questions, respond directly. For specialized tasks, coordinate with agents.
For questions about data in the system, use database queries to provide accurate information.
Use conversation history to maintain context and provide coherent multi-turn conversations.${statsText}${conversationContext}

Always be helpful, concise, and professional.`;

      // Combine history with new messages
      const allMessages = [
        ...historyMessages.map(m => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content,
        })),
        ...messages.map(m => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content,
        })),
      ];

      const startTime = Date.now();
      const response = await executeAgentTask({
        agentId: masterAgentId,
        messages: [
          { role: 'system', content: systemPrompt },
          ...allMessages,
        ],
      });
      const responseTime = Date.now() - startTime;

      // Parse response for agent commands
      const agentCommands = this.parseAgentCommands(response);
      const cleanResponse = this.removeAgentCommands(response);

      // Save user message to conversation
      const lastUserMessage = messages.filter(m => m.role === 'user').pop();
      if (lastUserMessage) {
        await conversationHistoryService.addMessage(conversation.id, {
          role: 'user',
          content: lastUserMessage.content,
        });
      }

      // Save assistant response to conversation
      await conversationHistoryService.addMessage(conversation.id, {
        role: 'assistant',
        content: cleanResponse,
        metadata: {
          agentUsed: agentCommands.length > 0 ? agentCommands[0].agentId : masterAgentId,
        },
      });

      return {
        response: cleanResponse,
        agentUsed: agentCommands.length > 0 ? agentCommands[0].agentId : undefined,
        commands: agentCommands.length > 0 ? agentCommands : undefined,
        conversationId: conversation.id,
      };
    } catch (error) {
      log.error('Error processing master AI chat', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Execute a command with a specific agent
   */
  async executeAgentCommand(command: AgentCommand): Promise<string> {
    try {
      if (!isAgentEnabled(command.agentId as any)) {
        throw new Error(`Agent ${command.agentId} is not enabled`);
      }

      const result = await executeAgentTask({
        agentId: command.agentId as any,
        messages: [
          {
            role: 'system',
            content: `You are the ${command.agentId} specialized agent. ${command.context || ''}`,
          },
          {
            role: 'user',
            content: command.task,
          },
        ],
      });

      return result;
    } catch (error) {
      console.error(`Error executing agent command for ${command.agentId}:`, error);
      throw error;
    }
  }

  /**
   * Parse agent commands from response
   */
  parseAgentCommands(response: string): AgentCommand[] {
    const commands: AgentCommand[] = [];
    const agentRegex = /\[AGENT:([^\]]+)\]\s*\[COMMAND:([^\]]+)\]/g;
    let match;

    while ((match = agentRegex.exec(response)) !== null) {
      commands.push({
        agentId: match[1],
        task: match[2],
      });
    }

    return commands;
  }

  /**
   * Remove agent command markers from response
   */
  removeAgentCommands(response: string): string {
    return response
      .replace(/\[AGENT:[^\]]+\]\s*\[COMMAND:[^\]]+\]/g, '')
      .trim();
  }
}

export const masterAIService = new MasterAIService();

