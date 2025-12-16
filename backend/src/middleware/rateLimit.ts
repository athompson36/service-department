/**
 * Rate Limiting Middleware
 * 
 * Handles rate limiting for API requests
 */

import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

/**
 * Create a rate limiter with custom options
 */
export function createRateLimiter(options: {
  windowMs?: number;
  max?: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}) {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000, // 15 minutes
    max: options.max || 100, // Limit each IP to 100 requests per windowMs
    message: options.message || 'Too many requests from this IP, please try again later.',
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    skipSuccessfulRequests: options.skipSuccessfulRequests || false,
    skipFailedRequests: options.skipFailedRequests || false,
  });
}

/**
 * Rate limiter that respects API key rate limits
 */
export function createApiKeyRateLimiter() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // If API key has custom rate limit, use it
    if (req.apiKey?.rateLimit) {
      const limiter = createRateLimiter({
        windowMs: 60 * 1000, // 1 minute
        max: req.apiKey.rateLimit,
        message: `Rate limit exceeded for API key. Limit: ${req.apiKey.rateLimit} requests per minute.`,
      });
      return limiter(req, res, next);
    }

    // Use default rate limit
    next();
  };
}

/**
 * Default rate limiter (200 requests per 15 minutes - increased for health monitoring)
 */
export const defaultRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Increased from 100 to accommodate health monitoring and multiple clients
  message: 'Too many requests, please try again later.',
  skipSuccessfulRequests: false, // Count all requests
  skipFailedRequests: false,
});

/**
 * Strict rate limiter (10 requests per minute)
 */
export const strictRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  message: 'Too many requests, please slow down.',
});

/**
 * Upload rate limiter (5 requests per minute)
 */
export const uploadRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  message: 'Too many upload requests, please try again later.',
});

