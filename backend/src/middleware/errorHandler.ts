/**
 * Global Error Handler Middleware
 * 
 * Catches all errors and formats them consistently
 */

import { Request, Response, NextFunction } from 'express';
import { sendErrorResponse, AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { captureException, addBreadcrumb } from '../utils/errorTracking';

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

  // Add breadcrumb for error tracking
  addBreadcrumb(
    `Error in ${req.method} ${req.path}`,
    'error',
    'error',
    {
      method: req.method,
      path: req.path,
      errorMessage: err.message,
      errorName: err.name,
    }
  );

  // Capture non-operational errors to Sentry
  if (!(err instanceof AppError) || !err.isOperational) {
    captureException(err, {
      method: req.method,
      path: req.path,
      requestId: (req as any).requestId,
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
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

