/**
 * Logging Middleware
 * 
 * Enhanced logging for monitoring and debugging
 */

import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

export interface LoggedRequest extends Request {
  requestId?: string;
  startTime?: number;
}

/**
 * Request logging middleware
 */
export function requestLogger(
  req: LoggedRequest,
  res: Response,
  next: NextFunction
): void {
  // Generate request ID for tracing
  req.requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  req.startTime = Date.now();

  // Log request
  const logData: any = {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    query: req.query,
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.headers['user-agent'],
  };

  if ((req as AuthenticatedRequest).apiKey) {
    logData.apiKeyId = (req as AuthenticatedRequest).apiKey?.id;
  }

  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`, logData);

  // Log response when finished
  res.on('finish', () => {
    const duration = req.startTime ? Date.now() - req.startTime : 0;
    const logData: any = {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    };

    if (res.statusCode >= 400) {
      console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode}`, logData);
    } else {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode}`, logData);
    }
  });

  next();
}

/**
 * Error logging middleware
 */
export function errorLogger(
  err: Error,
  req: LoggedRequest,
  res: Response,
  next: NextFunction
): void {
  const logData: any = {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    error: {
      name: err.name,
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    },
  };

  console.error(`[${new Date().toISOString()}] ERROR ${req.method} ${req.path}`, logData);

  next(err);
}










