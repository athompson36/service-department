/**
 * Master AI Service
 * Coordinates with specialized AI agents to handle complex queries
 */

import { executeAgentTask, isAgentEnabled, getAllAgentStatuses } from './aiAgentService';
import { getAgentConfig } from '../config/aiAgents';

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
   */
  async processChatMessage(
    messages: MasterAIMessage[],
    availableAgents: string[] = []
  ): Promise<{ response: string; agentUsed?: string; commands?: AgentCommand[] }> {
    try {
      // Get available agents if not provided
      if (availableAgents.length === 0) {
        const allAgents = await getAllAgentStatuses();
        availableAgents = allAgents
          .filter(a => a.configured && a.enabled)
          .map(a => a.id);
      }

      // Use email-ai agent as the master coordinator (GPT-4o-mini for cost efficiency)
      const masterAgentId = 'email-ai';
      
      // Build system prompt for master AI
      const systemPrompt = `You are the Master AI Assistant for The Service Department. You coordinate with specialized AI agents to help users.

Available specialized agents:
${availableAgents.map(id => {
  const config = getAgentConfig(id);
  return `- ${id}: ${config?.description || 'Specialized agent'}`;
}).join('\n')}

Your capabilities:
1. Answer general questions about the system
2. Coordinate with specialized agents when needed
3. Understand user intent and route to appropriate agents
4. Provide helpful responses about jobs, customers, invoices, employees, etc.
5. Help with navigation and app features

When a user asks something that requires a specialized agent:
- Use the format: [AGENT:agent-id] [COMMAND:task description]
- Example: [AGENT:job-interpretation] [COMMAND:Analyze this job description and extract materials needed]

For general questions, respond directly. For specialized tasks, coordinate with agents.

Always be helpful, concise, and professional.`;

      const response = await executeAgentTask({
        agentId: masterAgentId,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map(m => ({
            role: m.role as 'user' | 'assistant' | 'system',
            content: m.content,
          })),
        ],
      });

      // Parse response for agent commands
      const agentCommands = this.parseAgentCommands(response);
      const cleanResponse = this.removeAgentCommands(response);

      return {
        response: cleanResponse,
        agentUsed: agentCommands.length > 0 ? agentCommands[0].agentId : undefined,
        commands: agentCommands.length > 0 ? agentCommands : undefined,
      };
    } catch (error) {
      console.error('Error processing master AI chat:', error);
      throw error;
    }
  }

  /**
   * Execute a command with a specific agent
   */
  async executeAgentCommand(command: AgentCommand): Promise<string> {
    try {
      if (!isAgentEnabled(command.agentId)) {
        throw new Error(`Agent ${command.agentId} is not enabled`);
      }

      const result = await executeAgentTask({
        agentId: command.agentId,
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

