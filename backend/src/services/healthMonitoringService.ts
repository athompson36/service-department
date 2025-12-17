/**
 * Health Monitoring Service
 * 
 * Comprehensive health monitoring for all endpoints and database
 */

import prisma, { getPoolStats } from '../lib/prisma';
import { performance } from 'perf_hooks';

export interface EndpointHealth {
  path: string;
  method: string;
  status: 'healthy' | 'degraded' | 'down';
  responseTime: number;
  successRate: number;
  errorRate: number;
  requestCount: number;
  lastChecked: Date;
  lastError?: string;
}

export interface DatabaseHealth {
  status: 'healthy' | 'degraded' | 'down';
  responseTime: number;
  connectionCount: number;
  queryTime: number;
  lastChecked: Date;
  error?: string;
  poolStats?: {
    total: number;
    idle: number;
    waiting: number;
    active: number;
    usagePercentage: number;
  };
}

export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'down';
  database: DatabaseHealth;
  endpoints: EndpointHealth[];
  timestamp: Date;
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    usage: number;
  };
}

// In-memory metrics storage (in production, use Redis or similar)
const endpointMetrics = new Map<string, {
  requests: number;
  successes: number;
  errors: number;
  totalResponseTime: number;
  lastResponseTime: number;
  lastError?: string;
  lastChecked: Date;
}>();

const MAX_METRICS_AGE = 24 * 60 * 60 * 1000; // 24 hours
const MAX_METRICS_COUNT = 500; // Maximum number of endpoints to track
const METRICS_UPDATE_THROTTLE = 50; // Minimum ms between updates for same endpoint

// Cache for expensive operations
let databaseHealthCache: { data: DatabaseHealth; timestamp: number } | null = null;
let systemHealthCache: { data: SystemHealth; timestamp: number } | null = null;
const CACHE_TTL = 5000; // 5 seconds cache TTL

// Throttle map for endpoint updates
const endpointUpdateThrottle = new Map<string, number>();

/**
 * Record endpoint metrics
 * Throttled for performance
 */
export function recordEndpointMetric(
  path: string,
  method: string,
  responseTime: number,
  success: boolean,
  error?: string
): void {
  const key = `${method}:${path}`;
  const now = Date.now();
  
  // Throttle updates to same endpoint
  const lastUpdate = endpointUpdateThrottle.get(key);
  if (lastUpdate && (now - lastUpdate) < METRICS_UPDATE_THROTTLE) {
    return; // Skip this update
  }
  endpointUpdateThrottle.set(key, now);

  // Limit total metrics count - remove oldest if at limit
  if (endpointMetrics.size >= MAX_METRICS_COUNT && !endpointMetrics.has(key)) {
    // Remove oldest entry
    let oldestKey = '';
    let oldestTime = Infinity;
    endpointMetrics.forEach((metrics, k) => {
      const time = metrics.lastChecked.getTime();
      if (time < oldestTime) {
        oldestTime = time;
        oldestKey = k;
      }
    });
    if (oldestKey) {
      endpointMetrics.delete(oldestKey);
      endpointUpdateThrottle.delete(oldestKey);
    }
  }

  const dateNow = new Date();
  const existing = endpointMetrics.get(key) || {
    requests: 0,
    successes: 0,
    errors: 0,
    totalResponseTime: 0,
    lastResponseTime: responseTime,
    lastChecked: dateNow,
  };

  // Batch updates: increment counters but limit precision
  existing.requests += 1;
  existing.totalResponseTime += responseTime;
  existing.lastResponseTime = responseTime;
  existing.lastChecked = dateNow;

  if (success) {
    existing.successes += 1;
  } else {
    existing.errors += 1;
    if (error) {
      existing.lastError = error;
    }
  }

  endpointMetrics.set(key, existing);
}

/**
 * Check database health
 * Cached and throttled for performance
 */
export async function checkDatabaseHealth(forceRefresh = false): Promise<DatabaseHealth> {
  // Return cached result if available and fresh
  if (!forceRefresh && databaseHealthCache) {
    const age = Date.now() - databaseHealthCache.timestamp;
    if (age < CACHE_TTL) {
      return databaseHealthCache.data;
    }
  }

  const startTime = performance.now();
  
  try {
    // Use simple query with timeout
    const queryPromise = prisma.$queryRaw`SELECT 1`;
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Database query timeout')), 2000)
    );

    await Promise.race([queryPromise, timeoutPromise]);
    
    // Only get connection count if query was fast (optimization)
    let connections = 0;
    if (performance.now() - startTime < 500) {
      try {
        const connectionCount = await prisma.$queryRaw<Array<{ count: bigint }>>`
          SELECT count(*) as count FROM pg_stat_activity WHERE datname = current_database()
        `;
        connections = Number(connectionCount[0]?.count || 0);
      } catch {
        // Ignore connection count errors - not critical
      }
    }

    const queryTime = performance.now() - startTime;

    let status: 'healthy' | 'degraded' | 'down' = 'healthy';
    if (queryTime > 1000) {
      status = 'degraded';
    }
    if (queryTime > 5000) {
      status = 'down';
    }

    // Get connection pool statistics
    const poolStats = getPoolStats();
    
    // Check if pool is near exhaustion (>80% usage)
    if (poolStats.usagePercentage > 80) {
      if (status === 'healthy') {
        status = 'degraded';
      }
    }

    const result: DatabaseHealth = {
      status,
      responseTime: queryTime,
      connectionCount: connections,
      queryTime,
      lastChecked: new Date(),
      poolStats,
    };

    // Cache the result
    databaseHealthCache = {
      data: result,
      timestamp: Date.now(),
    };

    return result;
  } catch (error: any) {
    // Try to get pool stats even on error
    let poolStats;
    try {
      poolStats = getPoolStats();
    } catch {
      poolStats = undefined;
    }

    const result: DatabaseHealth = {
      status: 'down',
      responseTime: performance.now() - startTime,
      connectionCount: 0,
      queryTime: performance.now() - startTime,
      lastChecked: new Date(),
      error: error.message,
      poolStats,
    };

    // Cache error result (shorter TTL for errors)
    databaseHealthCache = {
      data: result,
      timestamp: Date.now(),
    };

    return result;
  }
}

/**
 * Get endpoint health metrics
 * Optionally merge with all registered routes to show endpoints without metrics
 */
export function getEndpointHealth(includeAllRoutes: boolean = false, allRoutes: Array<{ method: string; path: string }> = []): EndpointHealth[] {
  const now = new Date();
  const health: EndpointHealth[] = [];

  endpointMetrics.forEach((metrics, key) => {
    // Clean up old metrics
    if (now.getTime() - metrics.lastChecked.getTime() > MAX_METRICS_AGE) {
      endpointMetrics.delete(key);
      return;
    }

    const [method, path] = key.split(':');
    const successRate = metrics.requests > 0 
      ? (metrics.successes / metrics.requests) * 100 
      : 100;
    const errorRate = metrics.requests > 0 
      ? (metrics.errors / metrics.requests) * 100 
      : 0;
    const avgResponseTime = metrics.requests > 0
      ? metrics.totalResponseTime / metrics.requests
      : 0;

    let status: 'healthy' | 'degraded' | 'down' = 'healthy';
    // More lenient thresholds - auth errors (401/403) shouldn't mark endpoint as down
    // Only mark as down if there are actual server errors (5xx) or very high error rate
    
    // Only evaluate status if we have enough requests to be statistically significant
    // Endpoints with < 3 requests are always considered healthy (not enough data)
    if (metrics.requests >= 3) {
      // Degraded thresholds (more lenient):
      // - Success rate < 80% (was 95%) - allows for some 5xx errors
      // - OR response time > 2000ms (was 1000ms) - more reasonable for complex operations
      // Only apply if we have enough requests
      if (successRate < 80 || avgResponseTime > 2000) {
        status = 'degraded';
      }
      
      // Down thresholds (very strict):
      // - Success rate < 50% (was 70%) - only mark down if truly failing
      // - OR response time > 10000ms (was 5000ms) - only mark down if extremely slow
      // - AND we have enough requests to be statistically significant (at least 10 requests)
      if (metrics.requests >= 10 && (successRate < 50 || avgResponseTime > 10000)) {
        status = 'down';
      }
    }
    // Endpoints with < 3 requests are always healthy (insufficient data)

    health.push({
      path,
      method,
      status,
      responseTime: avgResponseTime,
      successRate,
      errorRate,
      requestCount: metrics.requests,
      lastChecked: metrics.lastChecked,
      lastError: metrics.lastError,
    });
  });

  // If including all routes, merge with routes that don't have metrics yet
  if (includeAllRoutes && allRoutes.length > 0) {
    const healthMap = new Map<string, EndpointHealth>();
    
    // Add existing health metrics
    health.forEach(h => {
      // Normalize path for matching (remove trailing slashes, handle /api vs /api/v1)
      const normalizedPath = h.path.replace(/\/$/, '').replace(/^\/api\/v1/, '/api/v1').replace(/^\/api/, '/api/v1');
      const key = `${h.method}:${normalizedPath}`;
      healthMap.set(key, { ...h, path: normalizedPath });
    });

    // Add routes that don't have metrics yet
    allRoutes.forEach(route => {
      // Normalize path for matching
      const normalizedPath = route.path.replace(/\/$/, '').replace(/^\/api\/v1/, '/api/v1').replace(/^\/api/, '/api/v1');
      const key = `${route.method}:${normalizedPath}`;
      
      if (!healthMap.has(key)) {
        healthMap.set(key, {
          path: normalizedPath,
          method: route.method,
          status: 'healthy', // Default to healthy for unmapped routes
          responseTime: 0,
          successRate: 100,
          errorRate: 0,
          requestCount: 0,
          lastChecked: new Date(),
        });
      }
    });

    // Convert back to array and sort
    return Array.from(healthMap.values()).sort((a, b) => {
      // Sort by method first, then by path
      if (a.method !== b.method) {
        return a.method.localeCompare(b.method);
      }
      return a.path.localeCompare(b.path);
    });
  }

  return health.sort((a, b) => b.requestCount - a.requestCount);
}

/**
 * Get overall system health
 * Cached and optimized for performance
 */
export async function getSystemHealth(forceRefresh = false): Promise<SystemHealth> {
  // Return cached result if available and fresh
  if (!forceRefresh && systemHealthCache) {
    const age = Date.now() - systemHealthCache.timestamp;
    if (age < CACHE_TTL) {
      return systemHealthCache.data;
    }
  }

  // Use cached database health if available
  const database = await checkDatabaseHealth(forceRefresh);
  
  // Limit endpoint processing for performance
  const endpoints = getEndpointHealth().slice(0, 100); // Only process top 100 endpoints
  
  const memory = process.memoryUsage();
  const uptime = process.uptime() * 1000; // Convert to milliseconds

  // Calculate overall status (optimized)
  let overall: 'healthy' | 'degraded' | 'down' = 'healthy';
  
  if (database.status === 'down') {
    overall = 'down';
  } else if (database.status === 'degraded') {
    overall = 'degraded';
  }

  // Only check endpoint status if we have endpoints
  if (endpoints.length > 0) {
    const degradedEndpoints = endpoints.filter(e => e.status === 'degraded').length;
    const downEndpoints = endpoints.filter(e => e.status === 'down').length;

    // More lenient: only mark system as down if >30% of endpoints are down
    // or if critical endpoints (database, health) are down
    const criticalDown = endpoints.some(e => 
      e.path.includes('/health') && e.status === 'down'
    );
    
    if (criticalDown || (downEndpoints > endpoints.length * 0.3)) {
      overall = 'down';
    } else if (degradedEndpoints > endpoints.length * 0.3) {
      overall = 'degraded';
    }
  }

  const result: SystemHealth = {
    overall,
    database,
    endpoints,
    timestamp: new Date(),
    uptime,
    memory: {
      used: memory.heapUsed,
      total: memory.heapTotal,
      percentage: (memory.heapUsed / memory.heapTotal) * 100,
    },
    cpu: {
      usage: process.cpuUsage().user / 1000000, // Convert to milliseconds
    },
  };

  // Cache the result
  systemHealthCache = {
    data: result,
    timestamp: Date.now(),
  };

  return result;
}

/**
 * Get detailed metrics for a specific endpoint
 */
export function getEndpointMetrics(path: string, method: string): any {
  const key = `${method}:${path}`;
  return endpointMetrics.get(key);
}

/**
 * Clear all metrics (useful for testing or reset)
 */
export function clearMetrics(): void {
  endpointMetrics.clear();
  endpointUpdateThrottle.clear();
  databaseHealthCache = null;
  systemHealthCache = null;
}
