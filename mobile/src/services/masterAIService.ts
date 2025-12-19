/**
 * Master AI Service
 * API functions for Master AI conversation management
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface Conversation {
  id: string;
  title: string;
  summary?: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface ConversationDetail extends Conversation {
  messages: Message[];
}

export interface CreateConversationData {
  title?: string;
  sessionId?: string;
}

export interface UpdateConversationData {
  title?: string;
}

export const masterAIService = {
  /**
   * Create a new conversation
   */
  async createConversation(data?: CreateConversationData): Promise<Conversation> {
    const response = await apiClient.post<ApiResponse<Conversation>>(
      '/master-ai/conversations',
      data || {}
    );
    return response.data.data;
  },

  /**
   * Get all conversations for the current user/session
   */
  async getConversations(params?: {
    sessionId?: string;
    limit?: number;
    offset?: number;
  }): Promise<Conversation[]> {
    const response = await apiClient.get<ApiResponse<Conversation[]>>(
      '/master-ai/conversations',
      { params }
    );
    return response.data.data;
  },

  /**
   * Get a specific conversation by ID
   */
  async getConversation(id: string): Promise<ConversationDetail> {
    const response = await apiClient.get<ApiResponse<ConversationDetail>>(
      `/master-ai/conversations/${id}`
    );
    return response.data.data;
  },

  /**
   * Update a conversation (e.g., change title)
   */
  async updateConversation(
    id: string,
    data: UpdateConversationData
  ): Promise<Conversation> {
    const response = await apiClient.patch<ApiResponse<Conversation>>(
      `/master-ai/conversations/${id}`,
      data
    );
    return response.data.data;
  },

  /**
   * Delete a conversation
   */
  async deleteConversation(id: string): Promise<void> {
    await apiClient.delete(`/master-ai/conversations/${id}`);
  },

  /**
   * Get conversation summary
   */
  async getConversationSummary(id: string): Promise<{ summary: string }> {
    const response = await apiClient.get<ApiResponse<{ summary: string }>>(
      `/master-ai/conversations/${id}/summary`
    );
    return response.data.data;
  },
};

