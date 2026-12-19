/**
 * CSRF Protection Middleware
 * Protects against Cross-Site Request Forgery attacks
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger';
import { ForbiddenError } from '../utils/errors';

const log = logger.withContext('CSRF');

// Store tokens in memory (in production, use Redis or session store)
const tokenStore = new Map<string, { token: string; expiresAt: Date }>();

// Clean up expired tokens every hour
setInterval(() => {
  const now = new Date();
  for (const [key, value] of tokenStore.entries()) {
    if (value.expiresAt < now) {
      tokenStore.delete(key);
    }
  }
}, 60 * 60 * 1000);

/**
 * Generate CSRF token
 */
export function generateCSRFToken(sessionId?: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  
  if (sessionId) {
    tokenStore.set(sessionId, {
      token,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });
  }

  return token;
}

/**
 * Verify CSRF token
 */
export function verifyCSRFToken(token: string, sessionId?: string): boolean {
  if (!token) {
    return false;
  }

  if (sessionId) {
    const stored = tokenStore.get(sessionId);
    if (!stored) {
      return false;
    }

    if (stored.expiresAt < new Date()) {
      tokenStore.delete(sessionId);
      return false;
    }

    return stored.token === token;
  }

  // If no session ID, allow token (for stateless APIs with API keys)
  // In production, implement proper token validation
  return true;
}

/**
 * CSRF protection middleware
 */
export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip CSRF for GET, HEAD, OPTIONS
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // Skip CSRF for API key authenticated requests (stateless)
  if (req.headers['x-api-key']) {
    return next();
  }

  // Skip CSRF for JWT / FS-Tech Beta token authenticated requests (stateless headers)
  const authHeader = req.headers.authorization;
  if ((authHeader && authHeader.startsWith('Bearer ')) || req.headers['x-fstech-token']) {
    return next();
  }

  // Skip CSRF for public auth & FS-Tech Beta Access login/logout endpoints
  if (
    req.path.startsWith('/api/v1/auth/') ||
    req.path.startsWith('/api/auth/') ||
    req.path.startsWith('/beta-access/')
  ) {
    return next();
  }

  // Get token from header or body
  const token = req.headers['x-csrf-token'] as string || req.body?._csrf;

  if (!token) {
    log.warn('CSRF token missing', {
      method: req.method,
      path: req.path,
      ip: req.ip,
    });
    throw new ForbiddenError('CSRF token required');
  }

  // Get session ID from session or cookie
  const sessionId = (req as any).session?.id || req.cookies?.sessionId;

  if (!verifyCSRFToken(token, sessionId)) {
    log.warn('CSRF token invalid', {
      method: req.method,
      path: req.path,
      ip: req.ip,
    });
    throw new ForbiddenError('Invalid CSRF token');
  }

  next();
}

/**
 * Add CSRF token to response
 */
export function addCSRFToken(req: Request, res: Response, next: NextFunction): void {
  const sessionId = (req as any).session?.id || req.cookies?.sessionId || req.ip;
  const token = generateCSRFToken(sessionId);

  // Add token to response header
  res.setHeader('X-CSRF-Token', token);

  // Also add to response locals for template rendering
  res.locals.csrfToken = token;

  next();
}

/**
 * Get CSRF token endpoint
 */
export function getCSRFToken(req: Request, res: Response): void {
  const sessionId = (req as any).session?.id || req.cookies?.sessionId || req.ip;
  const token = generateCSRFToken(sessionId);

  res.json({
    success: true,
    data: {
      token,
    },
  });
}

