/**
 * AI Agent Performance Monitoring Service
 * Tracks agent performance metrics, response times, success rates, and usage statistics
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { AgentId } from '../config/aiAgents';

const log = logger.withContext('AIAgentMonitoring');

/**
 * Agent performance metrics
 */
export interface AgentMetrics {
  agentId: AgentId;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  averageTokensUsed: number;
  averageCost: number;
  totalCost: number;
  lastUsedAt: Date | null;
  errorRate: number;
}

/**
 * Agent performance record
 */
export interface AgentPerformanceRecord {
  id: string;
  agentId: AgentId;
  model: string;
  success: boolean;
  responseTime: number; // milliseconds
  tokensUsed?: number;
  cost?: number;
  errorMessage?: string;
  timestamp: Date;
}

/**
 * AI Agent Monitoring Service
 */
export class AIAgentMonitoringService {
  private performanceCache: Map<AgentId, AgentMetrics> = new Map();
  private cacheExpiry: Map<AgentId, number> = new Map();
  private readonly CACHE_TTL = 60000; // 1 minute

  /**
   * Record agent performance
   */
  async recordPerformance(record: Omit<AgentPerformanceRecord, 'id' | 'timestamp'>): Promise<void> {
    try {
      // Store in memory for quick access
      const key = `${record.agentId}:${Date.now()}`;
      
      // In production, you might want to store in database
      // For now, we'll use in-memory storage with periodic persistence
      
      // Update metrics cache
      await this.updateMetricsCache(record.agentId, record);
      
      log.debug('Recorded agent performance', {
        agentId: record.agentId,
        success: record.success,
        responseTime: record.responseTime,
      });
    } catch (error) {
      log.error('Error recording agent performance', error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Get agent metrics
   */
  async getAgentMetrics(agentId: AgentId, forceRefresh = false): Promise<AgentMetrics> {
    // Check cache
    if (!forceRefresh && this.performanceCache.has(agentId)) {
      const expiry = this.cacheExpiry.get(agentId) || 0;
      if (Date.now() < expiry) {
        return this.performanceCache.get(agentId)!;
      }
    }

    // Calculate metrics from records (in production, query database)
    const metrics = await this.calculateMetrics(agentId);
    
    // Update cache
    this.performanceCache.set(agentId, metrics);
    this.cacheExpiry.set(agentId, Date.now() + this.CACHE_TTL);
    
    return metrics;
  }

  /**
   * Get all agent metrics
   */
  async getAllAgentMetrics(): Promise<AgentMetrics[]> {
    // In production, this would query all agents from database
    // For now, return cached metrics
    const metrics: AgentMetrics[] = [];
    
    for (const [agentId, cachedMetrics] of this.performanceCache.entries()) {
      const expiry = this.cacheExpiry.get(agentId) || 0;
      if (Date.now() < expiry) {
        metrics.push(cachedMetrics);
      } else {
        // Refresh expired cache
        const freshMetrics = await this.getAgentMetrics(agentId, true);
        metrics.push(freshMetrics);
      }
    }
    
    return metrics;
  }

  /**
   * Get agent performance history
   */
  async getPerformanceHistory(
    agentId: AgentId,
    startDate?: Date,
    endDate?: Date,
    limit = 100
  ): Promise<AgentPerformanceRecord[]> {
    // In production, query from database
    // For now, return empty array
    return [];
  }

  /**
   * Calculate metrics from performance records
   */
  private async calculateMetrics(agentId: AgentId): Promise<AgentMetrics> {
    // In production, this would query database
    // For now, return default metrics
    return {
      agentId,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      averageTokensUsed: 0,
      averageCost: 0,
      totalCost: 0,
      lastUsedAt: null,
      errorRate: 0,
    };
  }

  /**
   * Update metrics cache with new record
   */
  private async updateMetricsCache(
    agentId: AgentId,
    record: Omit<AgentPerformanceRecord, 'id' | 'timestamp'>
  ): Promise<void> {
    const current = this.performanceCache.get(agentId) || {
      agentId,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      averageTokensUsed: 0,
      averageCost: 0,
      totalCost: 0,
      lastUsedAt: null,
      errorRate: 0,
    };

    // Update metrics
    current.totalRequests++;
    if (record.success) {
      current.successfulRequests++;
    } else {
      current.failedRequests++;
    }

    // Update averages (exponential moving average)
    const alpha = 0.1; // Smoothing factor
    current.averageResponseTime = current.averageResponseTime === 0
      ? record.responseTime
      : current.averageResponseTime * (1 - alpha) + record.responseTime * alpha;

    if (record.tokensUsed) {
      current.averageTokensUsed = current.averageTokensUsed === 0
        ? record.tokensUsed
        : current.averageTokensUsed * (1 - alpha) + record.tokensUsed * alpha;
    }

    if (record.cost) {
      current.totalCost += record.cost;
      current.averageCost = current.totalCost / current.totalRequests;
    }

    current.lastUsedAt = new Date();
    current.errorRate = current.failedRequests / current.totalRequests;

    this.performanceCache.set(agentId, current);
  }

  /**
   * Get agent health status
   */
  async getAgentHealth(agentId: AgentId): Promise<{
    healthy: boolean;
    metrics: AgentMetrics;
    issues: string[];
  }> {
    const metrics = await this.getAgentMetrics(agentId);
    const issues: string[] = [];

    // Check error rate
    if (metrics.errorRate > 0.1) {
      issues.push(`High error rate: ${(metrics.errorRate * 100).toFixed(1)}%`);
    }

    // Check response time
    if (metrics.averageResponseTime > 10000) {
      issues.push(`Slow response time: ${metrics.averageResponseTime.toFixed(0)}ms`);
    }

    // Check if agent hasn't been used recently
    if (metrics.lastUsedAt) {
      const hoursSinceLastUse = (Date.now() - metrics.lastUsedAt.getTime()) / (1000 * 60 * 60);
      if (hoursSinceLastUse > 24) {
        issues.push(`Agent not used in ${hoursSinceLastUse.toFixed(1)} hours`);
      }
    }

    return {
      healthy: issues.length === 0,
      metrics,
      issues,
    };
  }
}

// Export singleton instance
export const aiAgentMonitoring = new AIAgentMonitoringService();
export default aiAgentMonitoring;

