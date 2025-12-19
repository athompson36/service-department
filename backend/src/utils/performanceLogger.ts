/**
 * Performance Logger
 * 
 * Logs performance metrics for operations and requests
 */

import { logger } from './logger';
import { performance } from 'perf_hooks';

const perfLogger = logger.withContext('Performance');

export interface PerformanceMetric {
  operation: string;
  duration: number; // milliseconds
  success: boolean;
  metadata?: Record<string, any>;
}

/**
 * Measure and log the performance of an async operation
 */
export async function measurePerformance<T>(
  operation: string,
  fn: () => Promise<T>,
  metadata?: Record<string, any>
): Promise<T> {
  const startTime = performance.now();

  try {
    const result = await fn();
    const duration = performance.now() - startTime;

    logPerformanceMetric({
      operation,
      duration,
      success: true,
      metadata,
    });

    return result;
  } catch (error) {
    const duration = performance.now() - startTime;

    logPerformanceMetric({
      operation,
      duration,
      success: false,
      metadata: {
        ...metadata,
        error: (error as Error).message,
      },
    });

    throw error;
  }
}

/**
 * Log a performance metric
 */
export function logPerformanceMetric(metric: PerformanceMetric): void {
  const { operation, duration, success, metadata } = metric;

  // Log slow operations as warnings
  if (duration > 5000) {
    perfLogger.warn(`Slow operation detected: ${operation}`, {
      duration: `${duration.toFixed(2)}ms`,
      success,
      ...metadata,
    });
  } else if (duration > 2000) {
    perfLogger.info(`Operation completed: ${operation}`, {
      duration: `${duration.toFixed(2)}ms`,
      success,
      ...metadata,
    });
  } else {
    perfLogger.debug(`Operation completed: ${operation}`, {
      duration: `${duration.toFixed(2)}ms`,
      success,
      ...metadata,
    });
  }
}

/**
 * Create a performance timer for manual tracking
 */
export class PerformanceTimer {
  private startTime: number;
  private operation: string;
  private metadata?: Record<string, any>;

  constructor(operation: string, metadata?: Record<string, any>) {
    this.operation = operation;
    this.metadata = metadata;
    this.startTime = performance.now();
  }

  /**
   * Stop the timer and log the metric
   */
  stop(success: boolean = true, additionalMetadata?: Record<string, any>): number {
    const duration = performance.now() - this.startTime;

    logPerformanceMetric({
      operation: this.operation,
      duration,
      success,
      metadata: {
        ...this.metadata,
        ...additionalMetadata,
      },
    });

    return duration;
  }

  /**
   * Get the current elapsed time without stopping
   */
  elapsed(): number {
    return performance.now() - this.startTime;
  }
}

/**
 * Middleware to log request performance
 */
export function requestPerformanceLogger(req: any, res: any, next: any): void {
  const timer = new PerformanceTimer(`${req.method} ${req.path}`, {
    method: req.method,
    path: req.path,
    ip: req.ip,
  });

  // Store timer on request for manual access
  req.performanceTimer = timer;

  // Log when response finishes
  res.on('finish', () => {
    timer.stop(res.statusCode < 400, {
      statusCode: res.statusCode,
    });
  });

  next();
}

