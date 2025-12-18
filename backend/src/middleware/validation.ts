/**
 * Validation Middleware
 * 
 * Provides middleware for request validation
 */

import { Request, Response, NextFunction } from 'express';
import { ValidationResult, validateId, validatePagination } from '../utils/validation';
import { ValidationError } from '../utils/errors';

/**
 * Validate request body against a validation function
 */
export function validateBody(validator: (data: any) => ValidationResult) {
  return (req: Request, res: Response, next: NextFunction) => {
    const validation = validator(req.body);
    
    if (!validation.isValid) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: validation.errors,
        },
      });
    }
    
    next();
  };
}

/**
 * Validate request parameters (ID format)
 */
export function validateParams(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  
  if (id && !validateId(id)) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid ID format',
      },
    });
  }
  
  next();
}

/**
 * Validate and parse pagination query parameters
 */
export function validatePaginationParams(req: Request, res: Response, next: NextFunction) {
  const { page, limit, errors } = validatePagination(req.query);
  
  if (errors.length > 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid pagination parameters',
        details: errors,
      },
    });
  }
  
  // Attach parsed values to request
  (req as any).pagination = { page, limit };
  next();
}

/**
 * Validate request body is not empty
 */
export function validateBodyNotEmpty(req: Request, res: Response, next: NextFunction) {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body is required',
      },
    });
  }
  
  next();
}

