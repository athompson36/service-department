/**
 * Rate Limiting Middleware
 * 
 * Rate limiting has been removed project-wide per user request.
 * This file is kept for backward compatibility but all limiters are no-ops.
 */

import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

/**
 * No-op rate limiter (rate limiting removed)
 */
export function createRateLimiter(options: {
  windowMs?: number;
  max?: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Rate limiting removed - always pass through
    next();
  };
}

/**
 * No-op API key rate limiter (rate limiting removed)
 */
export function createApiKeyRateLimiter() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // Rate limiting removed - always pass through
    next();
  };
}

/**
 * No-op default rate limiter (rate limiting removed)
 */
export const defaultRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  // Rate limiting removed - always pass through
  next();
};

/**
 * No-op strict rate limiter (rate limiting removed)
 */
export const strictRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  // Rate limiting removed - always pass through
  next();
};

/**
 * No-op upload rate limiter (rate limiting removed)
 */
export const uploadRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  // Rate limiting removed - always pass through
  next();
};

