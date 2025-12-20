/**
 * Request Handler Utility
 * Wraps route handlers with validation and error handling
 */

import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { asyncHandler, ValidationError } from './errors';
import { logger } from './logger';

const requestLogger = logger.withContext('RequestHandler');

/**
 * Validates express-validator results and handles errors
 */
export function validateRequest(req: Request, res: Response, next: NextFunction): void {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((err: any) => {
      if ('msg' in err && 'param' in err) {
        return `${err.param}: ${err.msg}`;
      }
      return 'validation failed';
    });
    throw new ValidationError(errorMessages.join(', '));
  }
  next();
}

/**
 * Wraps a route handler with validation and error handling
 * @param handler The route handler function
 * @param validators Optional array of express-validator validators
 */
export function handleRequest(
  handler: (req: Request, res: Response, next?: NextFunction) => Promise<any> | any,
  validators?: Array<(req: Request, res: Response, next: NextFunction) => any>
) {
  const middleware: Array<(req: Request, res: Response, next: NextFunction) => any> = [];

  // Add validators if provided
  if (validators && validators.length > 0) {
    middleware.push(...validators);
    middleware.push(validateRequest);
  }

  // Add the handler wrapped in asyncHandler
  middleware.push(asyncHandler(handler));

  return middleware;
}

