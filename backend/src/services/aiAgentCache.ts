/**
 * AI Agent Response Caching Service
 * Caches agent responses to reduce API calls and costs
 */

import crypto from 'crypto';
import { logger } from '../utils/logger';
import { AgentId } from '../config/aiAgents';

const log = logger.withContext('AIAgentCache');

/**
 * Cached response
 */
interface CachedResponse {
  response: string;
  timestamp: Date;
  agentId: AgentId;
  model: string;
  tokensUsed?: number;
  cost?: number;
}

/**
 * Cache configuration
 */
interface CacheConfig {
  enabled: boolean;
  ttl: number; // Time to live in milliseconds
  maxSize: number; // Maximum number of cached responses
}

/**
 * AI Agent Cache Service
 */
export class AIAgentCacheService {
  private cache: Map<string, CachedResponse> = new Map();
  private config: CacheConfig = {
    enabled: true,
    ttl: 3600000, // 1 hour default
    maxSize: 1000,
  };

  /**
   * Generate cache key from agent ID and messages
   */
  private generateCacheKey(
    agentId: AgentId,
    messages: Array<{ role: string; content: string | any }>,
    model: string
  ): string {
    // Create a hash of the agent ID, messages, and model
    const content = JSON.stringify({
      agentId,
      messages: messages.map(m => ({
        role: m.role,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      })),
      model,
    });
    
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    return `${agentId}:${hash}`;
  }

  /**
   * Get cached response
   */
  get(
    agentId: AgentId,
    messages: Array<{ role: string; content: string | any }>,
    model: string
  ): string | null {
    if (!this.config.enabled) {
      return null;
    }

    const key = this.generateCacheKey(agentId, messages, model);
    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    // Check if cache is expired
    const age = Date.now() - cached.timestamp.getTime();
    if (age > this.config.ttl) {
      this.cache.delete(key);
      log.debug('Cache expired', { agentId, key });
      return null;
    }

    log.debug('Cache hit', { agentId, key, age });
    return cached.response;
  }

  /**
   * Set cached response
   */
  set(
    agentId: AgentId,
    messages: Array<{ role: string; content: string | any }>,
    model: string,
    response: string,
    tokensUsed?: number,
    cost?: number
  ): void {
    if (!this.config.enabled) {
      return;
    }

    // Check cache size and evict oldest if needed
    if (this.cache.size >= this.config.maxSize) {
      this.evictOldest();
    }

    const key = this.generateCacheKey(agentId, messages, model);
    const cached: CachedResponse = {
      response,
      timestamp: new Date(),
      agentId,
      model,
      tokensUsed,
      cost,
    };

    this.cache.set(key, cached);
    log.debug('Cache set', { agentId, key });
  }

  /**
   * Evict oldest cache entries
   */
  private evictOldest(): void {
    // Sort by timestamp and remove oldest 10%
    const entries = Array.from(this.cache.entries())
      .sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime());
    
    const toEvict = Math.ceil(this.cache.size * 0.1);
    for (let i = 0; i < toEvict; i++) {
      this.cache.delete(entries[i][0]);
    }

    log.debug('Evicted cache entries', { count: toEvict });
  }

  /**
   * Clear cache for a specific agent
   */
  clearAgent(agentId: AgentId): void {
    const keysToDelete: string[] = [];
    for (const [key, cached] of this.cache.entries()) {
      if (cached.agentId === agentId) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.cache.delete(key));
    log.debug('Cleared agent cache', { agentId, count: keysToDelete.length });
  }

  /**
   * Clear all cache
   */
  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    log.debug('Cleared all cache', { size });
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    maxSize: number;
    hitRate: number;
    totalHits: number;
    totalMisses: number;
  } {
    // In production, track hits/misses
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize,
      hitRate: 0, // Would be calculated from hits/misses
      totalHits: 0,
      totalMisses: 0,
    };
  }

  /**
   * Update cache configuration
   */
  updateConfig(config: Partial<CacheConfig>): void {
    this.config = { ...this.config, ...config };
    log.debug('Updated cache config', this.config);
  }

  /**
   * Get cache configuration
   */
  getConfig(): CacheConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const aiAgentCache = new AIAgentCacheService();
export default aiAgentCache;

