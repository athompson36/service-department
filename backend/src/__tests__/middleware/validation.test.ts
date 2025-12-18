/**
 * Validation Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import {
  validateBody,
  validateParams,
  validatePaginationParams,
  validateBodyNotEmpty,
} from '../../middleware/validation';
import { validateCustomer, validateId } from '../../utils/validation';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

describe('Validation Middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
  });

  describe('validateBody', () => {
    it('should call next when validation passes', () => {
      const middleware = validateBody(validateCustomer);
      req.body = { name: 'Test Customer' };

      middleware(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 400 when validation fails', () => {
      const middleware = validateBody(validateCustomer);
      req.body = {}; // Missing required name field

      middleware(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: expect.any(Array),
        },
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('validateParams', () => {
    it('should call next when ID is valid', () => {
      req.params = { id: 'customer-123' };

      validateParams(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 400 when ID is invalid', () => {
      req.params = { id: 'invalid id with spaces' };

      validateParams(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid ID format',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should call next when no ID parameter', () => {
      req.params = {};

      validateParams(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
    });
  });

  describe('validatePaginationParams', () => {
    it('should call next with valid pagination params', () => {
      req.query = { page: '1', limit: '10' };

      validatePaginationParams(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect((req as any).pagination).toEqual({ page: 1, limit: 10 });
    });

    it('should return 400 with invalid pagination params', () => {
      req.query = { page: 'invalid', limit: '-1' };

      validatePaginationParams(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid pagination parameters',
          details: expect.any(Array),
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should use default pagination values', () => {
      req.query = {};

      validatePaginationParams(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect((req as any).pagination).toEqual({ page: 1, limit: 50 });
    });
  });

  describe('validateBodyNotEmpty', () => {
    it('should call next when body is not empty', () => {
      req.body = { name: 'Test' };

      validateBodyNotEmpty(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 400 when body is empty', () => {
      req.body = {};

      validateBodyNotEmpty(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request body is required',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 400 when body is null', () => {
      req.body = null as any;

      validateBodyNotEmpty(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next).not.toHaveBeenCalled();
    });
  });
});

