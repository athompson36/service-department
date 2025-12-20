/**
 * Performance Monitor
 * Tracks application performance metrics
 */

import { logger } from './logger';
import prisma from '../lib/prisma';

interface PerformanceMetrics {
  requestCount: number;
  errorCount: number;
  totalResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  avgResponseTime: number;
  p50: number;
  p95: number;
  p99: number;
  endpoints: Record<string, EndpointMetrics>;
}

interface EndpointMetrics {
  count: number;
  errors: number;
  totalTime: number;
  minTime: number;
  maxTime: number;
  responseTimes: number[];
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics;
  private responseTimes: number[] = [];
  private readonly maxSamples = 1000;
  private readonly windowSize = 60000; // 1 minute

  constructor() {
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      totalResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      avgResponseTime: 0,
      p50: 0,
      p95: 0,
      p99: 0,
      endpoints: {},
    };
  }

  /**
   * Record a request
   */
  recordRequest(
    method: string,
    path: string,
    duration: number,
    statusCode: number
  ): void {
    const endpoint = `${method} ${path}`;
    const isError = statusCode >= 400;

    // Update global metrics
    this.metrics.requestCount++;
    if (isError) {
      this.metrics.errorCount++;
    }

    this.metrics.totalResponseTime += duration;
    this.metrics.minResponseTime = Math.min(
      this.metrics.minResponseTime,
      duration
    );
    this.metrics.maxResponseTime = Math.max(
      this.metrics.maxResponseTime,
      duration
    );

    // Store response time sample
    this.responseTimes.push(duration);
    if (this.responseTimes.length > this.maxSamples) {
      this.responseTimes.shift();
    }

    // Update endpoint metrics
    if (!this.metrics.endpoints[endpoint]) {
      this.metrics.endpoints[endpoint] = {
        count: 0,
        errors: 0,
        totalTime: 0,
        minTime: Infinity,
        maxTime: 0,
        responseTimes: [],
      };
    }

    const endpointMetrics = this.metrics.endpoints[endpoint];
    endpointMetrics.count++;
    if (isError) {
      endpointMetrics.errors++;
    }
    endpointMetrics.totalTime += duration;
    endpointMetrics.minTime = Math.min(endpointMetrics.minTime, duration);
    endpointMetrics.maxTime = Math.max(endpointMetrics.maxTime, duration);
    endpointMetrics.responseTimes.push(duration);
    if (endpointMetrics.responseTimes.length > 100) {
      endpointMetrics.responseTimes.shift();
    }

    // Calculate percentiles
    this.calculatePercentiles();
  }

  /**
   * Calculate percentiles
   */
  private calculatePercentiles(): void {
    if (this.responseTimes.length === 0) {
      return;
    }

    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    this.metrics.p50 = this.percentile(sorted, 50);
    this.metrics.p95 = this.percentile(sorted, 95);
    this.metrics.p99 = this.percentile(sorted, 99);
    this.metrics.avgResponseTime =
      this.metrics.totalResponseTime / this.metrics.requestCount;
  }

  /**
   * Calculate percentile value
   */
  private percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0;
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Get current metrics
   */
  getMetrics(): PerformanceMetrics {
    return {
      ...this.metrics,
      endpoints: { ...this.metrics.endpoints },
    };
  }

  /**
   * Get endpoint metrics
   */
  getEndpointMetrics(endpoint: string): EndpointMetrics | null {
    return this.metrics.endpoints[endpoint] || null;
  }

  /**
   * Reset metrics
   */
  reset(): void {
    this.metrics = {
      requestCount: 0,
      errorCount: 0,
      totalResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      avgResponseTime: 0,
      p50: 0,
      p95: 0,
      p99: 0,
      endpoints: {},
    };
    this.responseTimes = [];
  }

  /**
   * Get error rate
   */
  getErrorRate(): number {
    if (this.metrics.requestCount === 0) return 0;
    return (this.metrics.errorCount / this.metrics.requestCount) * 100;
  }

  /**
   * Get system metrics
   */
  async getSystemMetrics() {
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();

    // Database metrics
    let dbMetrics = null;
    try {
      const start = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const dbResponseTime = Date.now() - start;
      dbMetrics = {
        status: 'connected',
        responseTime: dbResponseTime,
      };
    } catch (error) {
      dbMetrics = {
        status: 'disconnected',
        error: (error as Error).message,
      };
    }

    return {
      uptime,
      memory: {
        used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        external: Math.round(memoryUsage.external / 1024 / 1024),
        rss: Math.round(memoryUsage.rss / 1024 / 1024),
      },
      database: dbMetrics,
      performance: {
        requestCount: this.metrics.requestCount,
        errorCount: this.metrics.errorCount,
        errorRate: this.getErrorRate(),
        avgResponseTime: this.metrics.avgResponseTime,
        p50: this.metrics.p50,
        p95: this.metrics.p95,
        p99: this.metrics.p99,
      },
    };
  }
}

// Singleton instance
export const performanceMonitor = new PerformanceMonitor();

/**
 * Middleware to track request performance
 */
export function performanceMiddleware(
  req: any,
  res: any,
  next: () => void
): void {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    performanceMonitor.recordRequest(
      req.method,
      req.path,
      duration,
      res.statusCode
    );
  });

  next();
}

