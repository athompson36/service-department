/**
 * Cache Service
 * Provides caching layer with Redis support and in-memory fallback
 */

import { logger } from '../utils/logger';

const cacheLogger = logger.withContext('CacheService');

// In-memory cache as fallback
const memoryCache = new Map<string, { value: any; expiresAt: number }>();

let redisClient: any = null;
let useRedis = false;

/**
 * Initialize Redis client (optional)
 */
export async function initializeCache(redisUrl?: string): Promise<void> {
  if (!redisUrl) {
    cacheLogger.info('Redis not configured, using in-memory cache');
    return;
  }

  try {
    const redis = require('redis');
    redisClient = redis.createClient({ url: redisUrl });
    
    redisClient.on('error', (err: Error) => {
      cacheLogger.error('Redis client error', err);
      useRedis = false;
    });

    redisClient.on('connect', () => {
      cacheLogger.info('Redis client connected');
      useRedis = true;
    });

    await redisClient.connect();
    cacheLogger.info('Cache service initialized with Redis');
  } catch (error) {
    cacheLogger.warn('Failed to initialize Redis, using in-memory cache', error);
    useRedis = false;
  }
}

/**
 * Get value from cache
 */
export async function get<T = any>(key: string): Promise<T | null> {
  try {
    if (useRedis && redisClient) {
      const value = await redisClient.get(key);
      if (value) {
        return JSON.parse(value);
      }
      return null;
    }

    // Fallback to memory cache
    const cached = memoryCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    // Expired or not found
    if (cached) {
      memoryCache.delete(key);
    }

    return null;
  } catch (error) {
    cacheLogger.error('Error getting from cache', error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}

/**
 * Set value in cache
 */
export async function set(key: string, value: any, ttlSeconds?: number): Promise<void> {
  try {
    const serialized = JSON.stringify(value);

    if (useRedis && redisClient) {
      if (ttlSeconds) {
        await redisClient.setEx(key, ttlSeconds, serialized);
      } else {
        await redisClient.set(key, serialized);
      }
      return;
    }

    // Fallback to memory cache
    const expiresAt = ttlSeconds ? Date.now() + (ttlSeconds * 1000) : Number.MAX_SAFE_INTEGER;
    memoryCache.set(key, { value, expiresAt });

    // Clean up expired entries periodically (every 1000 operations)
    if (memoryCache.size % 1000 === 0) {
      cleanupMemoryCache();
    }
  } catch (error) {
    cacheLogger.error('Error setting cache', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Delete value from cache
 */
export async function del(key: string): Promise<void> {
  try {
    if (useRedis && redisClient) {
      await redisClient.del(key);
      return;
    }

    memoryCache.delete(key);
  } catch (error) {
    cacheLogger.error('Error deleting from cache', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Delete multiple keys matching pattern
 */
export async function delPattern(pattern: string): Promise<void> {
  try {
    if (useRedis && redisClient) {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
      return;
    }

    // Fallback: delete matching keys from memory cache
    const regex = new RegExp(pattern.replace('*', '.*'));
    for (const key of memoryCache.keys()) {
      if (regex.test(key)) {
        memoryCache.delete(key);
      }
    }
  } catch (error) {
    cacheLogger.error('Error deleting cache pattern', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Check if key exists in cache
 */
export async function exists(key: string): Promise<boolean> {
  try {
    if (useRedis && redisClient) {
      const result = await redisClient.exists(key);
      return result === 1;
    }

    const cached = memoryCache.get(key);
    return cached !== undefined && cached.expiresAt > Date.now();
  } catch (error) {
    cacheLogger.error('Error checking cache existence', error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}

/**
 * Get or set value (cache-aside pattern)
 */
export async function getOrSet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlSeconds?: number
): Promise<T> {
  const cached = await get<T>(key);
  if (cached !== null) {
    return cached;
  }

  const value = await fetcher();
  await set(key, value, ttlSeconds);
  return value;
}

/**
 * Invalidate cache by pattern
 */
export async function invalidate(pattern: string): Promise<void> {
  await delPattern(pattern);
}

/**
 * Clear all cache
 */
export async function clear(): Promise<void> {
  try {
    if (useRedis && redisClient) {
      await redisClient.flushDb();
      return;
    }

    memoryCache.clear();
  } catch (error) {
    cacheLogger.error('Error clearing cache', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Get cache statistics
 */
export async function getStats(): Promise<{
  type: 'redis' | 'memory';
  size: number;
  keys?: number;
}> {
  try {
    if (useRedis && redisClient) {
      const keys = await redisClient.dbSize();
      return {
        type: 'redis',
        size: keys,
        keys,
      };
    }

    return {
      type: 'memory',
      size: memoryCache.size,
    };
  } catch (error) {
    cacheLogger.error('Error getting cache stats', error instanceof Error ? error : new Error(String(error)));
    return {
      type: 'memory',
      size: memoryCache.size,
    };
  }
}

/**
 * Clean up expired entries from memory cache
 */
function cleanupMemoryCache(): void {
  const now = Date.now();
  for (const [key, cached] of memoryCache.entries()) {
    if (cached.expiresAt <= now) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Cache key generators
 */
export const cacheKeys = {
  customer: (id: string) => `customer:${id}`,
  job: (id: string) => `job:${id}`,
  quote: (id: string) => `quote:${id}`,
  invoice: (id: string) => `invoice:${id}`,
  user: (id: string) => `user:${id}`,
  list: (entity: string, filters?: string) => `list:${entity}${filters ? `:${filters}` : ''}`,
  report: (type: string, params?: string) => `report:${type}${params ? `:${params}` : ''}`,
};

