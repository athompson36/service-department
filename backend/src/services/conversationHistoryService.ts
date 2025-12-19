/**
 * Conversation History Service
 * Manages conversation history and context persistence for Master AI
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const log = logger.withContext('ConversationHistoryService');

/**
 * Conversation message
 */
export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    agentUsed?: string;
    tokensUsed?: number;
    cost?: number;
  };
}

/**
 * Conversation
 */
export interface Conversation {
  id: string;
  userId?: string;
  sessionId?: string;
  title?: string;
  messages: ConversationMessage[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: {
    totalTokens?: number;
    totalCost?: number;
    agentUsage?: Record<string, number>;
  };
}

/**
 * Conversation History Service
 */
export class ConversationHistoryService {
  private inMemoryConversations: Map<string, Conversation> = new Map();
  private readonly MAX_MESSAGES_PER_CONVERSATION = 100;
  private readonly MAX_CONVERSATION_AGE_DAYS = 30;

  /**
   * Create a new conversation
   */
  async createConversation(
    userId?: string,
    sessionId?: string,
    title?: string
  ): Promise<Conversation> {
    const conversation: Conversation = {
      id: `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      sessionId: sessionId || `session_${Date.now()}`,
      title: title || 'New Conversation',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: {
        totalTokens: 0,
        totalCost: 0,
        agentUsage: {},
      },
    };

    this.inMemoryConversations.set(conversation.id, conversation);
    log.debug('Created conversation', { conversationId: conversation.id, userId, sessionId });

    // In production, save to database
    // await prisma.conversation.create({ data: { ... } });

    return conversation;
  }

  /**
   * Get conversation by ID
   */
  async getConversation(conversationId: string): Promise<Conversation | null> {
    const conversation = this.inMemoryConversations.get(conversationId);
    
    if (!conversation) {
      // In production, query from database
      // return await prisma.conversation.findUnique({ where: { id: conversationId } });
      return null;
    }

    return conversation;
  }

  /**
   * Get conversations for a user or session
   */
  async getConversations(
    userId?: string,
    sessionId?: string,
    limit = 20
  ): Promise<Conversation[]> {
    const conversations: Conversation[] = [];

    for (const conversation of this.inMemoryConversations.values()) {
      if (userId && conversation.userId !== userId) continue;
      if (sessionId && conversation.sessionId !== sessionId) continue;
      conversations.push(conversation);
    }

    // Sort by updatedAt descending
    conversations.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

    return conversations.slice(0, limit);
  }

  /**
   * Add message to conversation
   */
  async addMessage(
    conversationId: string,
    message: Omit<ConversationMessage, 'timestamp'>
  ): Promise<ConversationMessage> {
    const conversation = await this.getConversation(conversationId);
    
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    const fullMessage: ConversationMessage = {
      ...message,
      timestamp: new Date(),
    };

    conversation.messages.push(fullMessage);
    conversation.updatedAt = new Date();

    // Limit message history
    if (conversation.messages.length > this.MAX_MESSAGES_PER_CONVERSATION) {
      conversation.messages = conversation.messages.slice(-this.MAX_MESSAGES_PER_CONVERSATION);
    }

    // Update metadata
    if (message.metadata) {
      if (message.metadata.tokensUsed) {
        conversation.metadata!.totalTokens = (conversation.metadata!.totalTokens || 0) + message.metadata.tokensUsed;
      }
      if (message.metadata.cost) {
        conversation.metadata!.totalCost = (conversation.metadata!.totalCost || 0) + message.metadata.cost;
      }
      if (message.metadata.agentUsed) {
        const agentUsage = conversation.metadata!.agentUsage || {};
        agentUsage[message.metadata.agentUsed] = (agentUsage[message.metadata.agentUsed] || 0) + 1;
        conversation.metadata!.agentUsage = agentUsage;
      }
    }

    this.inMemoryConversations.set(conversationId, conversation);
    log.debug('Added message to conversation', { conversationId, role: message.role });

    // In production, save to database
    // await prisma.conversationMessage.create({ data: { ... } });

    return fullMessage;
  }

  /**
   * Update conversation title
   */
  async updateConversationTitle(conversationId: string, title: string): Promise<void> {
    const conversation = await this.getConversation(conversationId);
    
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    conversation.title = title;
    conversation.updatedAt = new Date();
    this.inMemoryConversations.set(conversationId, conversation);

    log.debug('Updated conversation title', { conversationId, title });
  }

  /**
   * Delete conversation
   */
  async deleteConversation(conversationId: string): Promise<void> {
    const deleted = this.inMemoryConversations.delete(conversationId);
    
    if (!deleted) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    log.debug('Deleted conversation', { conversationId });

    // In production, delete from database
    // await prisma.conversation.delete({ where: { id: conversationId } });
  }

  /**
   * Clear old conversations
   */
  async clearOldConversations(): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.MAX_CONVERSATION_AGE_DAYS);

    let cleared = 0;
    for (const [id, conversation] of this.inMemoryConversations.entries()) {
      if (conversation.updatedAt < cutoffDate) {
        this.inMemoryConversations.delete(id);
        cleared++;
      }
    }

    log.info('Cleared old conversations', { count: cleared });
    return cleared;
  }

  /**
   * Get conversation context (recent messages for context)
   */
  async getConversationContext(
    conversationId: string,
    maxMessages = 10
  ): Promise<ConversationMessage[]> {
    const conversation = await this.getConversation(conversationId);
    
    if (!conversation) {
      return [];
    }

    // Return last N messages
    return conversation.messages.slice(-maxMessages);
  }

  /**
   * Get conversation summary
   */
  async getConversationSummary(conversationId: string): Promise<{
    messageCount: number;
    totalTokens: number;
    totalCost: number;
    agentUsage: Record<string, number>;
    duration: number; // in minutes
  }> {
    const conversation = await this.getConversation(conversationId);
    
    if (!conversation) {
      throw new Error(`Conversation ${conversationId} not found`);
    }

    const duration = (conversation.updatedAt.getTime() - conversation.createdAt.getTime()) / (1000 * 60);

    return {
      messageCount: conversation.messages.length,
      totalTokens: conversation.metadata?.totalTokens || 0,
      totalCost: conversation.metadata?.totalCost || 0,
      agentUsage: conversation.metadata?.agentUsage || {},
      duration,
    };
  }
}

// Export singleton instance
export const conversationHistoryService = new ConversationHistoryService();
export default conversationHistoryService;

