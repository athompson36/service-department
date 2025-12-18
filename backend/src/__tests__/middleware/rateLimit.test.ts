/**
 * Rate Limit Middleware Tests
 * 
 * Note: Rate limiting has been removed project-wide, so these are no-op functions
 */

import { Request, Response, NextFunction } from 'express';
import {
  createRateLimiter,
  createApiKeyRateLimiter,
  defaultRateLimiter,
  strictRateLimiter,
  uploadRateLimiter,
} from '../../middleware/rateLimit';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';
import { AuthenticatedRequest } from '../../middleware/auth';

describe('Rate Limit Middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
  });

  describe('createRateLimiter', () => {
    it('should return a no-op middleware that always calls next', () => {
      const limiter = createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 100,
      });

      limiter(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('createApiKeyRateLimiter', () => {
    it('should return a no-op middleware that always calls next', async () => {
      const limiter = createApiKeyRateLimiter();
      const authReq = req as AuthenticatedRequest;

      await limiter(authReq, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('defaultRateLimiter', () => {
    it('should always call next', () => {
      defaultRateLimiter(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('strictRateLimiter', () => {
    it('should always call next', () => {
      strictRateLimiter(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  describe('uploadRateLimiter', () => {
    it('should always call next', () => {
      uploadRateLimiter(req as Request, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});

