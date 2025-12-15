/**
 * Health Monitoring Middleware
 * 
 * Tracks all endpoint requests for health monitoring
 * Optimized with throttling for maximum performance
 */

import { Request, Response, NextFunction } from 'express';
import { performance } from 'perf_hooks';
import { recordEndpointMetric } from '../services/healthMonitoringService';

// Throttling configuration
const SAMPLE_RATE = 0.1; // Sample 10% of requests (adjust based on traffic)
const MIN_TRACKING_INTERVAL = 100; // Minimum ms between tracking same endpoint
const MAX_ENDPOINTS_TO_TRACK = 1000; // Maximum unique endpoints to track

// Track last recording time per endpoint to throttle
const lastRecordingTime = new Map<string, number>();

// Simple hash function for consistent sampling
function shouldSample(path: string, method: string): boolean {
  // Use consistent sampling based on endpoint
  const hash = (path + method).split('').reduce((acc, char) => {
    return ((acc << 5) - acc) + char.charCodeAt(0);
  }, 0);
  return Math.abs(hash % 100) < (SAMPLE_RATE * 100);
}

export function healthMonitoringMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip health endpoints themselves to avoid recursion
  if (req.path.startsWith('/api/health') || req.path.startsWith('/health')) {
    return next();
  }

  // Skip static assets and common non-API routes
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
    return next();
  }

  const path = req.path;
  const method = req.method;
  const key = `${method}:${path}`;

  // Throttle: Only sample a percentage of requests
  if (!shouldSample(path, method)) {
    return next();
  }

  // Throttle: Don't track if we've tracked this endpoint recently
  const lastTime = lastRecordingTime.get(key);
  const now = Date.now();
  if (lastTime && (now - lastTime) < MIN_TRACKING_INTERVAL) {
    return next();
  }

  // Limit number of tracked endpoints
  if (lastRecordingTime.size >= MAX_ENDPOINTS_TO_TRACK && !lastRecordingTime.has(key)) {
    return next();
  }

  const startTime = performance.now();
  lastRecordingTime.set(key, now);

  // Store original end function
  const originalEnd = res.end;

  // Override end to capture response (async to not block response)
  res.end = function (chunk?: any, encoding?: any) {
    // Use setImmediate to record metrics asynchronously without blocking response
    setImmediate(() => {
      try {
        const responseTime = performance.now() - startTime;
        const success = res.statusCode >= 200 && res.statusCode < 400;
        const error = res.statusCode >= 400 
          ? `HTTP ${res.statusCode}` 
          : undefined;

        // Record metric (non-blocking)
        recordEndpointMetric(path, method, responseTime, success, error);
      } catch (err) {
        // Silently fail - don't let monitoring break the app
        console.error('Health monitoring error:', err);
      }
    });

    // Call original end immediately
    originalEnd.call(this, chunk, encoding);
  };

  next();
}

