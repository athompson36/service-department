/**
 * AI Agent Service
 * 
 * Mobile service for managing AI agent configurations and contexts
 */

import apiClient from '../config/api';

export interface AgentConfig {
  id: string;
  name: string;
  description: string;
  defaultModel: string;
  availableModels: string[];
  contextFile: string;
  enabled: boolean;
  configured: boolean;
  contextLoaded: boolean;
  maxTokens?: number;
  temperature?: number;
}

export interface AgentStatus {
  id: string;
  name: string;
  enabled: boolean;
  configured: boolean;
  model: string;
  contextLoaded: boolean;
}

export interface AgentDetail extends AgentConfig {
  context: string;
}

export const aiAgentService = {
  /**
   * Get all AI agents
   */
  async getAgents(): Promise<AgentConfig[]> {
    const response = await apiClient.get<{ data: AgentConfig[] }>('/ai-agents');
    return response.data.data;
  },

  /**
   * Get specific agent details
   */
  async getAgent(agentId: string): Promise<AgentDetail> {
    const response = await apiClient.get<{ data: AgentDetail }>(`/ai-agents/${agentId}`);
    return response.data.data;
  },

  /**
   * Get agent status
   */
  async getAgentStatus(agentId: string): Promise<AgentStatus> {
    const response = await apiClient.get<{ data: AgentStatus }>(`/ai-agents/${agentId}/status`);
    return response.data.data;
  },

  /**
   * Update agent context (admin only)
   */
  async updateAgentContext(agentId: string, context: string): Promise<void> {
    await apiClient.put(`/ai-agents/${agentId}/context`, { context });
  },

  /**
   * Test an agent (admin only)
   */
  async testAgent(
    agentId: string,
    options: {
      messages: Array<{
        role: 'system' | 'user' | 'assistant';
        content: string;
      }>;
      model?: string;
      temperature?: number;
      maxTokens?: number;
    }
  ): Promise<string> {
    const response = await apiClient.post<{ data: { result: string } }>(
      `/ai-agents/${agentId}/test`,
      options
    );
    return response.data.data.result;
  },
};









