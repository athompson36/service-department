/**
 * Audit Logger
 * Logs sensitive operations for compliance and security auditing
 */

import { logger } from './logger';
import prisma from '../lib/prisma';

const auditLog = logger.withContext('Audit');

export interface AuditEvent {
  userId?: string;
  userEmail?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  error?: string;
}

/**
 * Log audit event
 */
export async function logAuditEvent(event: AuditEvent): Promise<void> {
  try {
    // Log to file/system logs
    const logMessage = `${event.action} on ${event.resource}${event.resourceId ? ` (${event.resourceId})` : ''}`;
    
    if (event.success) {
      auditLog.info(logMessage, {
        userId: event.userId,
        userEmail: event.userEmail,
        action: event.action,
        resource: event.resource,
        resourceId: event.resourceId,
        details: event.details,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
      });
    } else {
      auditLog.warn(logMessage, {
        userId: event.userId,
        userEmail: event.userEmail,
        action: event.action,
        resource: event.resource,
        resourceId: event.resourceId,
        details: event.details,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
        error: event.error,
      });
    }

    // Store in database for long-term audit trail
    // Note: This requires an AuditLog model in Prisma schema
    // For now, we'll just log to files
    // In production, you'd want to store in a separate audit database
  } catch (error: any) {
    // Don't throw - audit logging should never break the application
    auditLog.error('Failed to log audit event', error instanceof Error ? error : new Error(String(error)));
  }
}

/**
 * Audit middleware factory
 * Creates middleware to automatically log requests
 */
export function auditMiddleware(
  action: string,
  resource: string,
  options: {
    includeBody?: boolean;
    includeQuery?: boolean;
    sensitiveFields?: string[];
  } = {}
) {
  return async (req: any, res: Response, next: NextFunction): Promise<void> => {
    const startTime = Date.now();

    // Store original end function
    const originalEnd = res.end;
    const originalJson = res.json;

    // Override res.json to capture response
    res.json = function (body: any) {
      const duration = Date.now() - startTime;
      const success = res.statusCode < 400;

      // Extract details
      const details: Record<string, any> = {};
      
      if (options.includeBody && req.body) {
        details.body = sanitizeSensitiveFields(req.body, options.sensitiveFields || []);
      }
      
      if (options.includeQuery && req.query) {
        details.query = req.query;
      }

      // Log audit event
      logAuditEvent({
        userId: req.user?.id,
        userEmail: req.user?.email,
        action,
        resource,
        resourceId: req.params?.id || req.body?.id,
        details,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        success,
        error: success ? undefined : body?.error?.message,
      }).catch(() => {
        // Ignore audit logging errors
      });

      // Call original json
      return originalJson.call(this, body);
    };

    // Override res.end to capture non-JSON responses
    res.end = function (chunk?: any) {
      const duration = Date.now() - startTime;
      const success = res.statusCode < 400;

      if (!res.headersSent || res.statusCode >= 400) {
        logAuditEvent({
          userId: req.user?.id,
          userEmail: req.user?.email,
          action,
          resource,
          resourceId: req.params?.id,
          ipAddress: req.ip || req.connection.remoteAddress,
          userAgent: req.headers['user-agent'],
          success,
        }).catch(() => {
          // Ignore audit logging errors
        });
      }

      return originalEnd.call(this, chunk);
    };

    next();
  };
}

/**
 * Sanitize sensitive fields from audit logs
 */
function sanitizeSensitiveFields(
  data: any,
  sensitiveFields: string[]
): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sanitized = { ...data };

  for (const field of sensitiveFields) {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  }

  return sanitized;
}

/**
 * Common audit actions
 */
export const AuditActions = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  LOGIN: 'login',
  LOGOUT: 'logout',
  PASSWORD_CHANGE: 'password_change',
  API_KEY_CREATE: 'api_key_create',
  API_KEY_DELETE: 'api_key_delete',
  API_KEY_ROTATE: 'api_key_rotate',
  EXPORT: 'export',
  IMPORT: 'import',
  APPROVE: 'approve',
  REJECT: 'reject',
  PAYMENT: 'payment',
  REFUND: 'refund',
} as const;

/**
 * Common audit resources
 */
export const AuditResources = {
  CUSTOMER: 'customer',
  JOB: 'job',
  QUOTE: 'quote',
  INVOICE: 'invoice',
  PAYMENT: 'payment',
  USER: 'user',
  API_KEY: 'api_key',
  FILE: 'file',
  DATABASE: 'database',
  SYSTEM: 'system',
} as const;

// Import Response and NextFunction
import { Response, NextFunction } from 'express';

