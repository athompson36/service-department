/**
 * AI Cost Tracking Service
 * Tracks and reports costs for AI usage across all agents
 */

import { logger } from '../utils/logger';
import { AgentId } from '../config/aiAgents';

const log = logger.withContext('AICostTracking');

/**
 * Model pricing (per 1K tokens)
 * Prices are approximate and may vary
 */
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  'gpt-4o': { input: 0.0025, output: 0.01 },
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'gpt-4-turbo': { input: 0.01, output: 0.03 },
  'gpt-4': { input: 0.03, output: 0.06 },
  'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
  'gpt-3.5-turbo-16k': { input: 0.003, output: 0.004 },
  'o1-preview': { input: 0.015, output: 0.06 },
  'o1-mini': { input: 0.003, output: 0.012 },
};

/**
 * Cost record
 */
export interface CostRecord {
  agentId: AgentId;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  timestamp: Date;
}

/**
 * Cost summary
 */
export interface CostSummary {
  totalCost: number;
  costByAgent: Record<AgentId, number>;
  costByModel: Record<string, number>;
  costByDate: Record<string, number>;
  totalRequests: number;
  averageCostPerRequest: number;
  period: {
    start: Date;
    end: Date;
  };
}

/**
 * AI Cost Tracking Service
 */
export class AICostTrackingService {
  private costRecords: CostRecord[] = [];
  private readonly MAX_RECORDS = 10000; // Keep last 10k records in memory

  /**
   * Calculate cost for a model and token usage
   */
  calculateCost(
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const pricing = MODEL_PRICING[model];
    if (!pricing) {
      log.warn(`Unknown model pricing for ${model}, using default`);
      // Default to gpt-4o-mini pricing
      return (inputTokens / 1000) * 0.00015 + (outputTokens / 1000) * 0.0006;
    }

    const inputCost = (inputTokens / 1000) * pricing.input;
    const outputCost = (outputTokens / 1000) * pricing.output;
    return inputCost + outputCost;
  }

  /**
   * Record cost
   */
  recordCost(
    agentId: AgentId,
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const cost = this.calculateCost(model, inputTokens, outputTokens);
    
    const record: CostRecord = {
      agentId,
      model,
      inputTokens,
      outputTokens,
      cost,
      timestamp: new Date(),
    };

    // Add to records
    this.costRecords.push(record);

    // Trim if too many records
    if (this.costRecords.length > this.MAX_RECORDS) {
      this.costRecords = this.costRecords.slice(-this.MAX_RECORDS);
    }

    log.debug('Recorded AI cost', {
      agentId,
      model,
      inputTokens,
      outputTokens,
      cost: cost.toFixed(4),
    });

    return cost;
  }

  /**
   * Get cost summary
   */
  getCostSummary(startDate?: Date, endDate?: Date): CostSummary {
    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Last 30 days
    const end = endDate || new Date();

    const filtered = this.costRecords.filter(
      r => r.timestamp >= start && r.timestamp <= end
    );

    const totalCost = filtered.reduce((sum: any, r: any) => sum + r.cost, 0);
    const costByAgent: Partial<Record<AgentId, number>> = {};
    const costByModel: Record<string, number> = {};
    const costByDate: Record<string, number> = {};

    filtered.forEach(record => {
      // By agent
      costByAgent[record.agentId] = (costByAgent[record.agentId] || 0) + record.cost;

      // By model
      costByModel[record.model] = (costByModel[record.model] || 0) + record.cost;

      // By date
      const dateKey = record.timestamp.toISOString().split('T')[0];
      costByDate[dateKey] = (costByDate[dateKey] || 0) + record.cost;
    });

    return {
      totalCost,
      costByAgent: costByAgent as Record<AgentId, number>,
      costByModel,
      costByDate,
      totalRequests: filtered.length,
      averageCostPerRequest: filtered.length > 0 ? totalCost / filtered.length : 0,
      period: { start, end },
    };
  }

  /**
   * Get cost by agent
   */
  getCostByAgent(agentId: AgentId, startDate?: Date, endDate?: Date): number {
    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate || new Date();

    return this.costRecords
      .filter(r => r.agentId === agentId && r.timestamp >= start && r.timestamp <= end)
      .reduce((sum, r) => sum + r.cost, 0);
  }

  /**
   * Get cost by model
   */
  getCostByModel(model: string, startDate?: Date, endDate?: Date): number {
    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate || new Date();

    return this.costRecords
      .filter(r => r.model === model && r.timestamp >= start && r.timestamp <= end)
      .reduce((sum, r) => sum + r.cost, 0);
  }

  /**
   * Get daily cost trend
   */
  getDailyCostTrend(days: number = 30): Array<{ date: string; cost: number }> {
    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);

    const filtered = this.costRecords.filter(
      r => r.timestamp >= start && r.timestamp <= end
    );

    const dailyCosts: Record<string, number> = {};
    filtered.forEach(record => {
      const dateKey = record.timestamp.toISOString().split('T')[0];
      dailyCosts[dateKey] = (dailyCosts[dateKey] || 0) + record.cost;
    });

    // Fill in missing dates with 0
    const result: Array<{ date: string; cost: number }> = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(start);
      date.setDate(date.getDate() + i);
      const dateKey = date.toISOString().split('T')[0];
      result.push({
        date: dateKey,
        cost: dailyCosts[dateKey] || 0,
      });
    }

    return result;
  }

  /**
   * Get top cost drivers
   */
  getTopCostDrivers(limit: number = 10): Array<{ agentId: AgentId; model: string; cost: number; requests: number }> {
    const summary = this.getCostSummary();
    const drivers: Array<{ agentId: AgentId; model: string; cost: number; requests: number }> = [];

    // Group by agent and model
    const grouped: Record<string, { cost: number; requests: number }> = {};
    this.costRecords.forEach(record => {
      const key = `${record.agentId}:${record.model}`;
      if (!grouped[key]) {
        grouped[key] = { cost: 0, requests: 0 };
      }
      grouped[key].cost += record.cost;
      grouped[key].requests++;
    });

    // Convert to array and sort
    Object.entries(grouped).forEach(([key, data]) => {
      const [agentId, model] = key.split(':');
      drivers.push({
        agentId: agentId as AgentId,
        model,
        cost: data.cost,
        requests: data.requests,
      });
    });

    return drivers
      .sort((a, b) => b.cost - a.cost)
      .slice(0, limit);
  }

  /**
   * Clear cost records
   */
  clearRecords(): void {
    const count = this.costRecords.length;
    this.costRecords = [];
    log.info('Cleared cost records', { count });
  }
}

// Export singleton instance
export const aiCostTracking = new AICostTrackingService();
export default aiCostTracking;

