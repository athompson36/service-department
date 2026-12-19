/**
 * Standardized Error Handling
 * 
 * Provides standardized error classes and error response formatting
 */

import { Response } from 'express';
import { logger } from './logger';

export enum ErrorCode {
  // Validation errors (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  
  // Authentication errors (401)
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_API_KEY = 'INVALID_API_KEY',
  EXPIRED_API_KEY = 'EXPIRED_API_KEY',
  
  // Authorization errors (403)
  FORBIDDEN = 'FORBIDDEN',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  
  // Not found errors (404)
  NOT_FOUND = 'NOT_FOUND',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  
  // Conflict errors (409)
  CONFLICT = 'CONFLICT',
  DUPLICATE = 'DUPLICATE',
  ALREADY_EXISTS = 'ALREADY_EXISTS',
  
  // Rate limiting (429)
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  TOO_MANY_REQUESTS = 'TOO_MANY_REQUESTS',
  
  // Server errors (500)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  
  // Service unavailable (503)
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: any;
  public readonly isOperational: boolean;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 500,
    details?: any,
    isOperational: boolean = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = isOperational;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: any) {
    super(ErrorCode.VALIDATION_ERROR, message, 400, details);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id ${id} not found` : `${resource} not found`;
    super(ErrorCode.NOT_FOUND, message, 404);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(ErrorCode.UNAUTHORIZED, message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(ErrorCode.FORBIDDEN, message, 403);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(ErrorCode.CONFLICT, message, 409, details);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, originalError?: Error) {
    super(
      ErrorCode.DATABASE_ERROR,
      message,
      500,
      process.env.NODE_ENV === 'development' ? { originalError: originalError?.message } : undefined
    );
  }
}

/**
 * Format error response for API
 */
export function formatErrorResponse(error: Error | AppError): {
  error: {
    code: string;
    message: string;
    details?: any;
  };
} {
  if (error instanceof AppError) {
    return {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details && { details: error.details }),
      },
    };
  }

  // Handle Prisma errors
  if (error.name === 'PrismaClientKnownRequestError') {
    const prismaError = error as any;
    if (prismaError.code === 'P2002') {
      return {
        error: {
          code: ErrorCode.DUPLICATE,
          message: 'A record with this value already exists',
          ...(process.env.NODE_ENV !== 'production' && prismaError.meta ? { details: prismaError.meta } : {}),
        },
      };
    }
    if (prismaError.code === 'P2025') {
      return {
        error: {
          code: ErrorCode.NOT_FOUND,
          message: 'Record not found',
        },
      };
    }
  }

  // Generic error
  return {
    error: {
      code: ErrorCode.INTERNAL_ERROR,
      message: process.env.NODE_ENV === 'production' 
        ? 'An internal error occurred' 
        : error.message,
    },
  };
}

/**
 * Send error response
 */
export function sendErrorResponse(
  res: Response,
  error: Error | AppError,
  context?: string
): void {
  const errorResponse = formatErrorResponse(error);
  let statusCode = error instanceof AppError ? error.statusCode : 500;
  if (!(error instanceof AppError) && error.name === 'PrismaClientKnownRequestError') {
    const code = (error as any).code;
    if (code === 'P2002') statusCode = 409;
    else if (code === 'P2025') statusCode = 404;
  }

  // Log error
  if (error instanceof AppError && error.isOperational) {
    logger.warn(`[${context || 'API'}] ${error.message}`, errorResponse);
  } else {
    logger.error(
      `[${context || 'API'}] ${error.message}`,
      error instanceof Error ? error : undefined,
      errorResponse
    );
  }

  res.status(statusCode).json(errorResponse);
}

/**
 * Async error handler wrapper
 */
export function asyncHandler(
  fn: (req: any, res: Response, next: any) => Promise<any>
) {
  return (req: any, res: Response, next: any) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      sendErrorResponse(res, error, `${req.method} ${req.path}`);
    });
  };
}

