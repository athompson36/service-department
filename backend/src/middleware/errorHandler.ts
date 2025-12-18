/**
 * Global Error Handler Middleware
 * 
 * Catches all errors and formats them consistently
 */

import { Request, Response, NextFunction } from 'express';
import { sendErrorResponse, AppError } from '../utils/errors';
import { logger } from '../utils/logger';

const errorLogger = logger.withContext('ErrorHandler');

/**
 * Global error handler middleware
 * Must be added last in the middleware chain
 */
export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // If response already sent, delegate to default Express error handler
  if (res.headersSent) {
    return next(err);
  }

  sendErrorResponse(res, err, `${req.method} ${req.path}`);
}

/**
 * 404 handler for unmatched routes
 */
export function notFoundHandler(req: Request, res: Response): void {
  errorLogger.warn(`Route not found: ${req.method} ${req.path}`);
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
}

