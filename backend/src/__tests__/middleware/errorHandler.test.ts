/**
 * Error Handler Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import { errorHandler, notFoundHandler } from '../../middleware/errorHandler';
import { AppError, ValidationError, NotFoundError } from '../../utils/errors';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';
import * as errorTracking from '../../utils/errorTracking';

jest.mock('../../utils/errorTracking');

describe('Error Handler Middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('errorHandler', () => {
    it('should handle AppError and send formatted response', () => {
      const error = new ValidationError('Invalid input');
      
      errorHandler(error as Error, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
        },
      });
    });

    it('should handle generic Error and send 500 response', () => {
      const error = new Error('Generic error');
      
      errorHandler(error, req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalled();
      expect((res.json as jest.Mock).mock.calls[0][0].error).toHaveProperty('code');
    });

    it('should capture non-operational errors to Sentry', () => {
      const error = new Error('Non-operational error');
      
      errorHandler(error, req as Request, res as Response, next);

      expect(errorTracking.captureException).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          method: req.method,
          path: req.path,
        })
      );
    });

    it('should not capture operational errors to Sentry', () => {
      const error = new ValidationError('Operational error');
      
      errorHandler(error as Error, req as Request, res as Response, next);

      expect(errorTracking.captureException).not.toHaveBeenCalled();
    });

    it('should add breadcrumb for error tracking', () => {
      const error = new Error('Test error');
      
      errorHandler(error, req as Request, res as Response, next);

      expect(errorTracking.addBreadcrumb).toHaveBeenCalledWith(
        expect.stringContaining(req.method!),
        'error',
        'error',
        expect.objectContaining({
          method: req.method,
          path: req.path,
        })
      );
    });

    it('should delegate to next if response already sent', () => {
      (res as any).headersSent = true;
      const error = new Error('Test error');
      
      errorHandler(error, req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('notFoundHandler', () => {
    it('should return 404 for unmatched routes', () => {
      notFoundHandler(req as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'NOT_FOUND',
          message: `Route ${req.method} ${req.path} not found`,
        },
      });
    });
  });
});

