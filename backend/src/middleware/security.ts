/**
 * Security Middleware
 * Provides security-related middleware functions
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

const securityLogger = logger.withContext('Security');

/**
 * Request size limit middleware
 * Limits the size of request bodies to prevent DoS attacks
 */
export function requestSizeLimit(maxSize: number = 10 * 1024 * 1024) { // 10MB default
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = req.headers['content-length'];
    
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      if (size > maxSize) {
        securityLogger.warn('Request size limit exceeded', {
          size,
          maxSize,
          path: req.path,
          ip: req.ip,
        });
        res.status(413).json({
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: `Request body exceeds maximum size of ${maxSize / 1024 / 1024}MB`,
          },
        });
        return;
      }
    }
    
    next();
  };
}

/**
 * Request sanitization middleware
 * Removes potentially dangerous characters from request body
 */
export function sanitizeRequest(req: Request, res: Response, next: NextFunction): void {
  // Sanitize query parameters
  if (req.query) {
    for (const key in req.query) {
      if (typeof req.query[key] === 'string') {
        req.query[key] = sanitizeString(req.query[key] as string);
      }
    }
  }

  // Sanitize body (if it's an object with string values)
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }

  next();
}

/**
 * Sanitize a string value
 */
function sanitizeString(value: string): string {
  if (typeof value !== 'string') return value;
  
  // Remove null bytes
  value = value.replace(/\0/g, '');
  
  // Remove control characters (except newlines, tabs, carriage returns)
  value = value.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
  
  return value;
}

/**
 * Recursively sanitize object values
 */
function sanitizeObject(obj: any): any {
  if (typeof obj !== 'object' || obj === null) {
    return typeof obj === 'string' ? sanitizeString(obj) : obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  const sanitized: any = {};
  for (const key in obj) {
    if (
      Object.prototype.hasOwnProperty.call(obj, key) &&
      key !== '__proto__' &&
      key !== 'constructor' &&
      key !== 'prototype'
    ) {
      sanitized[key] = sanitizeObject(obj[key]);
    }
  }

  return sanitized;
}

/**
 * XSS Protection headers middleware
 */
export function xssProtection(req: Request, res: Response, next: NextFunction): void {
  // Set XSS protection headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  
  // Content Security Policy (can be customized per route)
  if (!res.getHeader('Content-Security-Policy')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; font-src 'self' data:; connect-src 'self' https: https://cloudflareinsights.com ws: wss:;"
    );
  }
  
  next();
}

/**
 * SQL Injection prevention helper
 * Validates that string inputs don't contain SQL injection patterns
 */
export function validateNoSQLInjection(value: string): boolean {
  if (typeof value !== 'string') return true;
  
  // Common SQL injection patterns
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
    /('|(\\')|(;)|(\\\\)|(\/\*)|(\*\/)|(--)|(\+)|(\%))/,
    /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
    /(\b(UNION|JOIN)\b)/i,
  ];
  
  return !sqlPatterns.some(pattern => pattern.test(value));
}

/**
 * File upload security validation
 * Enhanced validation for uploaded files
 */
export function validateFileUpload(file: any): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'No file provided' };
  }

  // Check file size (additional check beyond multer)
  const maxSize = 50 * 1024 * 1024; // 50MB
  if (file.size > maxSize) {
    return { valid: false, error: `File size exceeds maximum of ${maxSize / 1024 / 1024}MB` };
  }

  // Check for dangerous file extensions
  const dangerousExtensions = [
    '.exe', '.bat', '.cmd', '.sh', '.ps1', '.vbs', '.js', '.jar',
    '.html', '.htm', '.svg', '.php', '.phtml', '.jsp', '.aspx',
  ];
  const fileExt = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.'));
  if (dangerousExtensions.includes(fileExt)) {
    return { valid: false, error: `File type ${fileExt} is not allowed` };
  }

  // Validate MIME type matches extension
  const mimeTypeMap: Record<string, string[]> = {
    '.jpg': ['image/jpeg', 'image/jpg'],
    '.jpeg': ['image/jpeg', 'image/jpg'],
    '.png': ['image/png'],
    '.gif': ['image/gif'],
    '.pdf': ['application/pdf'],
    '.csv': ['text/csv', 'text/plain', 'application/csv'],
  };

  if (mimeTypeMap[fileExt]) {
    if (!mimeTypeMap[fileExt].includes(file.mimetype)) {
      return { valid: false, error: 'File MIME type does not match file extension' };
    }
  }

  // Check for null bytes in filename
  if (
    (typeof file.originalname === 'string' && file.originalname.includes('\0')) ||
    (typeof file.filename === 'string' && file.filename.includes('\0'))
  ) {
    return { valid: false, error: 'Invalid characters in filename' };
  }

  return { valid: true };
}

/**
 * Rate limiting per IP (basic implementation)
 * Note: For production, use a proper rate limiting library like express-rate-limit with Redis
 */
const requestCounts = new Map<string, { count: number; resetTime: number }>();

export function basicRateLimit(
  windowMs: number = 15 * 60 * 1000, // 15 minutes
  maxRequests: number = 100 // 100 requests per window
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    // Clean up old entries
    if (requestCounts.size > 10000) {
      for (const [key, value] of requestCounts.entries()) {
        if (value.resetTime < now) {
          requestCounts.delete(key);
        }
      }
    }

    const record = requestCounts.get(ip);
    
    if (!record || record.resetTime < now) {
      // New window
      requestCounts.set(ip, { count: 1, resetTime: now + windowMs });
      next();
      return;
    }

    if (record.count >= maxRequests) {
      securityLogger.warn('Rate limit exceeded', { ip, path: req.path });
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
        },
      });
      return;
    }

    record.count++;
    next();
  };
}

