/**
 * Authorization Middleware Tests
 */

import { Response, NextFunction } from 'express';
import { requireAdmin, requireStaff, optionalAuth } from '../../middleware/authorization';
import { AuthenticatedRequest } from '../../middleware/auth';
import { createMockAuthenticatedRequest, createMockResponse } from '../utils/testHelpers';

describe('Authorization Middleware', () => {
  let req: Partial<AuthenticatedRequest>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    res = createMockResponse();
    next = jest.fn();
  });

  describe('requireAdmin', () => {
    it('should call next when user is admin', () => {
      req = createMockAuthenticatedRequest({ id: 'user-1', role: 'admin' });

      requireAdmin(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      req = createMockAuthenticatedRequest();
      delete req.user;

      requireAdmin(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when user is not admin', () => {
      req = createMockAuthenticatedRequest({ id: 'user-1', role: 'staff' });

      requireAdmin(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Admin access required. Only administrators can perform this action.',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('requireStaff', () => {
    it('should call next when user is admin', () => {
      req = createMockAuthenticatedRequest({ id: 'user-1', role: 'admin' });

      requireStaff(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should call next when user is staff', () => {
      req = createMockAuthenticatedRequest({ id: 'user-1', role: 'staff' });

      requireStaff(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should return 401 when user is not authenticated', () => {
      req = createMockAuthenticatedRequest();
      delete req.user;

      requireStaff(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 403 when user has invalid role', () => {
      req = createMockAuthenticatedRequest({ id: 'user-1', role: 'invalid' as any });

      requireStaff(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'FORBIDDEN',
          message: 'Staff or admin access required',
        },
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('optionalAuth', () => {
    it('should always call next', () => {
      req = createMockAuthenticatedRequest();

      optionalAuth(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it('should call next even without user', () => {
      req = createMockAuthenticatedRequest();
      delete req.user;

      optionalAuth(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});

