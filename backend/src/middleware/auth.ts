/**
 * Authentication Middleware
 * 
 * Hardened API key authentication with security best practices
 */

import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { BetaAccessRequest, ensureBetaAppUser, isBetaAccessEnabled } from './betaAccess';

export interface AuthenticatedRequest extends Request {
  apiKey?: {
    id: string;
    name: string;
    userId?: string | null;
    permissions?: any;
    rateLimit?: number | null;
  };
  user?: {
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'staff';
  };
}

// API Key format validation
const API_KEY_PREFIX = 'tsd_';
const API_KEY_MIN_LENGTH = 64; // tsd_ prefix + 64 hex chars = 68 total
const API_KEY_MAX_LENGTH = 128;

// Brute force protection: track failed attempts per IP
const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILED_ATTEMPTS = 5;
const FAILED_ATTEMPT_WINDOW = 15 * 60 * 1000; // 15 minutes

/**
 * Generate a new API key
 */
export async function generateApiKey(): Promise<string> {
  // Generate a random 32-byte key (64 hex characters)
  const key = crypto.randomBytes(32).toString('hex');
  return `${API_KEY_PREFIX}${key}`;
}

/**
 * Hash an API key for storage
 */
export async function hashApiKey(key: string): Promise<string> {
  return bcrypt.hash(key, 12); // Increased rounds for better security
}

/**
 * Verify an API key against a hash
 */
export async function verifyApiKey(key: string, hash: string): Promise<boolean> {
  try {
    if (!key || !hash) {
      return false;
    }
    
    // Validate hash format (bcrypt hashes start with $2a$, $2b$, or $2y$)
    if (!hash.startsWith('$2')) {
      return false;
    }
    
    const result = await bcrypt.compare(key, hash);
    return result;
  } catch (error: any) {
    // Don't log sensitive information
    return false;
  }
}

/**
 * Validate API key format
 */
function validateApiKeyFormat(key: string): boolean {
  if (!key || typeof key !== 'string') {
    return false;
  }

  // Check prefix
  if (!key.startsWith(API_KEY_PREFIX)) {
    return false;
  }

  // Check length
  if (key.length < API_KEY_MIN_LENGTH || key.length > API_KEY_MAX_LENGTH) {
    return false;
  }

  // Check format (should be hex after prefix)
  const hexPart = key.substring(API_KEY_PREFIX.length);
  if (!/^[0-9a-f]+$/i.test(hexPart)) {
    return false;
  }

  return true;
}

/**
 * Check and update brute force protection
 */
function checkBruteForce(ip: string): boolean {
  const now = Date.now();
  const record = failedAttempts.get(ip);

  if (!record) {
    return false;
  }

  // Reset if window expired
  if (now > record.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }

  // Check if exceeded limit
  if (record.count >= MAX_FAILED_ATTEMPTS) {
    return true;
  }

  return false;
}

/**
 * Record failed authentication attempt
 */
function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const record = failedAttempts.get(ip);

  if (record && now < record.resetAt) {
    record.count += 1;
  } else {
    failedAttempts.set(ip, {
      count: 1,
      resetAt: now + FAILED_ATTEMPT_WINDOW,
    });
  }
}

/**
 * Clear failed attempts for successful authentication
 */
function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

/**
 * Extract JWT token from request
 */
function extractJWTToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      const token = parts[1];
      // If it doesn't look like an API key, treat as JWT
      if (!token.startsWith(API_KEY_PREFIX)) {
        return token;
      }
    }
  }
  return null;
}

/**
 * Verify JWT token and get user info
 */
async function verifyJWTToken(token: string): Promise<{ userId: string; email: string; role: string; apiKeyId: string } | null> {
  try {
    const JWT_SECRET =
      process.env.JWT_SECRET ||
      (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-must-be-at-least-32-chars-long' : '');
    if (!JWT_SECRET) {
      return null;
    }
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        apiKey: {
          select: {
            id: true,
            isActive: true,
          },
        },
      },
    });

    if (!user || !user.isActive || !user.apiKey || !user.apiKey.isActive) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role,
      apiKeyId: user.apiKey.id,
    };
  } catch (error) {
    return null;
  }
}

/**
 * Extract API key from request
 */
function extractApiKey(req: Request): string | null {
  // Priority 1: x-api-key header (explicit API key)
  const apiKeyHeader = req.headers['x-api-key'];
  if (apiKeyHeader && typeof apiKeyHeader === 'string') {
    return apiKeyHeader.trim();
  }

  // Priority 2: Authorization header (Bearer token - could be JWT or API key)
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length === 2 && parts[0].toLowerCase() === 'apikey') {
      return parts[1];
    }
    // If Bearer token, check if it's an API key format or JWT
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      const token = parts[1];
      // Check if it looks like an API key (starts with tsd_)
      if (token.startsWith(API_KEY_PREFIX)) {
        return token;
      }
      // Otherwise, it's a JWT token - handled separately
    }
  }

  return null;
}

/**
 * Get client IP address
 */
function getClientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string) ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/**
 * Authentication middleware
 * Verifies API key and attaches key info to request
 */
export async function authenticateApiKey(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const clientIp = getClientIp(req);
  const startTime = Date.now();

  try {
    // Check brute force protection
    if (checkBruteForce(clientIp)) {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many failed authentication attempts. Please try again later.',
        },
      });
      return;
    }

    // Try JWT token authentication first
    const jwtToken = extractJWTToken(req);
    if (jwtToken) {
      const jwtUser = await verifyJWTToken(jwtToken);
      if (jwtUser) {
        // JWT authentication successful
        clearFailedAttempts(clientIp);
        
        // Get full user info
        const user = await prisma.user.findUnique({
          where: { id: jwtUser.userId },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            apiKeyId: true,
          },
        });

        if (user && user.isActive) {
          req.user = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role as 'admin' | 'staff',
          };

          // Get API key info
          if (user.apiKeyId) {
            const apiKeyRecord = await prisma.apiKey.findUnique({
              where: { id: user.apiKeyId },
              select: {
                id: true,
                name: true,
                userId: true,
                permissions: true,
                rateLimit: true,
              },
            });

            if (apiKeyRecord) {
              req.apiKey = {
                id: apiKeyRecord.id,
                name: apiKeyRecord.name,
                userId: apiKeyRecord.userId || user.id,
                permissions: apiKeyRecord.permissions as any,
                rateLimit: apiKeyRecord.rateLimit,
              };

              // Update last used timestamp (non-blocking)
              prisma.apiKey.update({
                where: { id: apiKeyRecord.id },
                data: { lastUsedAt: new Date() },
              }).catch(() => {});
            }
          }

          if (process.env.NODE_ENV === 'development') {
            const duration = Date.now() - startTime;
            console.log(`[AUTH] JWT Success: ${(req as Request).method} ${(req as Request).path} (${duration}ms)`);
          }

          next();
          return;
        }
      }
      // If JWT verification failed, fall through to API key authentication
    }

    // Extract API key
    const apiKey = extractApiKey(req);

    if (!apiKey) {
      // Bridge verified FS-Tech Beta Access session into Service Department RBAC when enabled
      const betaReq = req as BetaAccessRequest;
      if (isBetaAccessEnabled() && betaReq.betaUser) {
        const appUser = betaReq.betaAppUser || (await ensureBetaAppUser(betaReq.betaUser));
        betaReq.betaAppUser = appUser;
        req.user = {
          id: appUser.id,
          email: appUser.email,
          name: appUser.name,
          role: appUser.role,
        };
        if (appUser.apiKeyId) {
          req.apiKey = {
            id: appUser.apiKeyId,
            name: `FS-Tech Beta (${betaReq.betaUser.username || appUser.email})`,
            userId: appUser.id,
            permissions: { source: 'fs-tech-beta', role: appUser.role },
            rateLimit: null,
          };
        }
        clearFailedAttempts(clientIp);
        next();
        return;
      }

      recordFailedAttempt(clientIp);
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required. Provide JWT token (Bearer <token>) or API key (x-api-key header).',
        },
      });
      return;
    }

    // Validate API key format
    if (!validateApiKeyFormat(apiKey)) {
      recordFailedAttempt(clientIp);
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid API key format',
        },
      });
      return;
    }

    // Query database for active API keys
    let apiKeys;
    try {
      // Ensure Prisma is connected
      await prisma.$connect().catch(() => {
        // Already connected, ignore
      });

      apiKeys = await prisma.apiKey.findMany({
        where: {
          isActive: true,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
        select: {
          id: true,
          key: true,
          name: true,
          userId: true,
          permissions: true,
          rateLimit: true,
        },
        take: 100, // Limit to prevent huge queries
      });
    } catch (dbError: any) {
      // Log full error for debugging
      console.error('[AUTH] Database query error:', {
        message: dbError.message,
        code: dbError.code,
        name: dbError.name,
        stack: dbError.stack?.substring(0, 500),
      });
      
      // Check if it's a connection error
      if (dbError.code === 'ECONNREFUSED' || dbError.code === 'ETIMEDOUT' || dbError.message?.includes('connect')) {
        res.status(503).json({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Database connection failed. Please try again later.',
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Authentication service error',
          },
        });
      }
      return;
    }

    // Try to match the key
    let matchedKey = null;
    for (const keyRecord of apiKeys) {
      try {
        const isValid = await verifyApiKey(apiKey, keyRecord.key);
        if (isValid) {
          matchedKey = keyRecord;
          break;
        }
      } catch (verifyError: any) {
        // Continue to next key on verification error
        continue;
      }
    }

    if (!matchedKey) {
      recordFailedAttempt(clientIp);
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired API key',
        },
      });
      return;
    }

    // Clear failed attempts on successful authentication
    clearFailedAttempts(clientIp);

    // Update last used timestamp (non-blocking)
    prisma.apiKey.update({
      where: { id: matchedKey.id },
      data: { lastUsedAt: new Date() },
    }).catch(() => {
      // Silently fail - don't block request
    });

    // Attach API key info to request
    req.apiKey = {
      id: matchedKey.id,
      name: matchedKey.name,
      userId: matchedKey.userId,
      permissions: matchedKey.permissions as any,
      rateLimit: matchedKey.rateLimit,
    };

    // Look up user by API key ID (user has apiKeyId, not the other way around)
    try {
      const user = await prisma.user.findFirst({
        where: { apiKeyId: matchedKey.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
        },
      });

      if (user && user.isActive) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as 'admin' | 'staff',
        };
        // Also update apiKey.userId for backwards compatibility
        req.apiKey.userId = user.id;
      }
    } catch (userError: any) {
      // Log error but don't fail authentication
      console.error('[AUTH] User lookup error:', userError.message);
      // API key is still valid, continue without user info
    }

    // Log successful authentication (only in development)
    if (process.env.NODE_ENV === 'development') {
      const duration = Date.now() - startTime;
      console.log(`[AUTH] Success: ${(req as Request).method} ${(req as Request).path} (${duration}ms)`);
    }

    next();
  } catch (error: any) {
    // Log error but don't expose details
    console.error('[AUTH] Authentication error:', error.message);
    
    // Only send response if one hasn't been sent yet
    if (!res.headersSent) {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Authentication service error',
        },
      });
    }
  }
}

/**
 * Optional authentication middleware
 * Attaches API key info if present, but doesn't require it
 */
export async function optionalAuthenticateApiKey(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Try JWT token authentication first (same as authenticateApiKey)
    const jwtToken = extractJWTToken(req);
    if (jwtToken) {
      const jwtUser = await verifyJWTToken(jwtToken);
      if (jwtUser) {
        // JWT authentication successful
        // Get full user info
        const user = await prisma.user.findUnique({
          where: { id: jwtUser.userId },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            apiKeyId: true,
          },
        });

        if (user && user.isActive) {
          req.user = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role as 'admin' | 'staff',
          };
          
          // Also set apiKey info if available
          if (user.apiKeyId) {
            try {
              const apiKey = await prisma.apiKey.findUnique({
                where: { id: user.apiKeyId },
                select: {
                  id: true,
                  name: true,
                  permissions: true,
                  rateLimit: true,
                },
              });
              
              if (apiKey) {
                req.apiKey = {
                  id: apiKey.id,
                  name: apiKey.name,
                  userId: user.id,
                  permissions: apiKey.permissions as any,
                  rateLimit: apiKey.rateLimit,
                };
              }
            } catch (apiKeyError) {
              // Continue without apiKey info
            }
          }
          
          next();
          return;
        }
      }
    }
    
    // Fall back to API key authentication
    const apiKey = extractApiKey(req);

    if (!apiKey || !validateApiKeyFormat(apiKey)) {
      const betaReq = req as BetaAccessRequest;
      if (isBetaAccessEnabled() && betaReq.betaUser) {
        const appUser = betaReq.betaAppUser || (await ensureBetaAppUser(betaReq.betaUser));
        betaReq.betaAppUser = appUser;
        req.user = {
          id: appUser.id,
          email: appUser.email,
          name: appUser.name,
          role: appUser.role,
        };
        if (appUser.apiKeyId) {
          req.apiKey = {
            id: appUser.apiKeyId,
            name: `FS-Tech Beta (${betaReq.betaUser.username || appUser.email})`,
            userId: appUser.id,
            permissions: { source: 'fs-tech-beta', role: appUser.role },
            rateLimit: null,
          };
        }
      }
      // Continue with bridged beta user (if any) or unauthenticated
      next();
      return;
    }

    // Try to authenticate
    const apiKeys = await prisma.apiKey.findMany({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
      select: {
        id: true,
        key: true,
        name: true,
        userId: true,
        permissions: true,
        rateLimit: true,
      },
    });

    let matchedKey = null;
    for (const keyRecord of apiKeys) {
      const isValid = await verifyApiKey(apiKey, keyRecord.key);
      if (isValid) {
        matchedKey = keyRecord;
        break;
      }
    }

    if (matchedKey) {
      // Update last used (non-blocking)
      prisma.apiKey.update({
        where: { id: matchedKey.id },
        data: { lastUsedAt: new Date() },
      }).catch(() => {});

      req.apiKey = {
        id: matchedKey.id,
        name: matchedKey.name,
        userId: matchedKey.userId,
        permissions: matchedKey.permissions as any,
        rateLimit: matchedKey.rateLimit,
      };

      // Look up user by API key ID (user has apiKeyId, not the other way around)
      try {
        const user = await prisma.user.findFirst({
          where: { apiKeyId: matchedKey.id },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
          },
        });

        if (user && user.isActive) {
          req.user = {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role as 'admin' | 'staff',
          };
          // Also update apiKey.userId for backwards compatibility
          req.apiKey.userId = user.id;
        }
      } catch (userError: any) {
        // Continue without user info
      }
    }

    next();
  } catch (error: any) {
    // Continue without authentication on error
    next();
  }
}
