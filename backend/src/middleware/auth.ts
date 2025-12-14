/**
 * Authentication Middleware
 * 
 * Handles API key authentication
 */

import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import crypto from 'crypto';
import bcrypt from 'bcrypt';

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

/**
 * Generate a new API key
 */
export async function generateApiKey(): Promise<string> {
  // Generate a random 32-byte key
  const key = crypto.randomBytes(32).toString('hex');
  return `tsd_${key}`;
}

/**
 * Hash an API key for storage
 */
export async function hashApiKey(key: string): Promise<string> {
  return bcrypt.hash(key, 10);
}

/**
 * Verify an API key against a hash
 */
export async function verifyApiKey(key: string, hash: string): Promise<boolean> {
  return bcrypt.compare(key, hash);
}

/**
 * Extract API key from request
 */
function extractApiKey(req: Request): string | null {
  // Check Authorization header: "Bearer <key>" or "ApiKey <key>"
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length === 2) {
      return parts[1];
    }
  }

  // Check x-api-key header
  const apiKeyHeader = req.headers['x-api-key'];
  if (apiKeyHeader && typeof apiKeyHeader === 'string') {
    return apiKeyHeader;
  }

  // Check query parameter (for backward compatibility, not recommended)
  const queryKey = req.query.apiKey;
  if (queryKey && typeof queryKey === 'string') {
    return queryKey;
  }

  return null;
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
  console.log('[AUTH DEBUG] authenticateApiKey called for path:', req.path);
  try {
    const apiKey = extractApiKey(req);
    console.log('[AUTH DEBUG] Extracted API key:', apiKey ? 'present' : 'missing');

    if (!apiKey) {
      console.log('[AUTH DEBUG] No API key, returning 401');
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'API key is required. Provide it in Authorization header (Bearer <key>) or x-api-key header.',
        },
      });
      return;
    }

    // Find all active API keys
    const apiKeys = await prisma.apiKey.findMany({
      where: {
        isActive: true,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
    });

    // Try to match the key
    let matchedKey = null;
    for (const keyRecord of apiKeys) {
      const isValid = await verifyApiKey(apiKey, keyRecord.key);
      if (isValid) {
        matchedKey = keyRecord;
        break;
      }
    }

    if (!matchedKey) {
      console.log('[AUTH DEBUG] No matched key, returning 401');
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired API key',
        },
      });
      return;
    }
    
    console.log('[AUTH DEBUG] Key matched, calling next()');

    // Update last used timestamp
    await prisma.apiKey.update({
      where: { id: matchedKey.id },
      data: { lastUsedAt: new Date() },
    }).catch(console.error); // Don't fail the request if update fails

    // Attach API key info to request
    req.apiKey = {
      id: matchedKey.id,
      name: matchedKey.name,
      userId: matchedKey.userId,
      permissions: matchedKey.permissions as any,
      rateLimit: matchedKey.rateLimit,
    };

    // If API key is linked to a user, attach user info
    if (matchedKey.userId) {
      console.log('[AUTH DEBUG] Looking up user:', matchedKey.userId);
      const user = await prisma.user.findUnique({
        where: { id: matchedKey.userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
        },
      });

      console.log('[AUTH DEBUG] User found:', user ? 'yes' : 'no');
      console.log('[AUTH DEBUG] User isActive:', user?.isActive);

      if (user && user.isActive) {
        req.user = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as 'admin' | 'staff',
        };
        console.log('[AUTH DEBUG] req.user set:', req.user.email);
      } else {
        console.log('[AUTH DEBUG] User not set - user missing or inactive');
      }
    } else {
      console.log('[AUTH DEBUG] No userId on matched key');
    }

    console.log('[AUTH DEBUG] About to call next()');
    next();
    console.log('[AUTH DEBUG] next() called');
  } catch (error: any) {
    console.error('[AUTH DEBUG] Error authenticating API key:', error);
    console.error('[AUTH DEBUG] Error stack:', error.stack);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to authenticate API key',
      },
    });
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
    const apiKey = extractApiKey(req);

    if (!apiKey) {
      // No API key provided, continue without authentication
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
      await prisma.apiKey.update({
        where: { id: matchedKey.id },
        data: { lastUsedAt: new Date() },
      }).catch(console.error);

      req.apiKey = {
        id: matchedKey.id,
        name: matchedKey.name,
        userId: matchedKey.userId,
        permissions: matchedKey.permissions as any,
        rateLimit: matchedKey.rateLimit,
      };
    }

    next();
  } catch (error: any) {
    console.error('Error in optional authentication:', error);
    // Continue without authentication on error
    next();
  }
}

