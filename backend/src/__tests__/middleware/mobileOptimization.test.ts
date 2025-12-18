/**
 * Mobile Optimization Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import {
  mobileOptimization,
  filterResponseData,
  optimizeResponse,
  MobileOptimizedRequest,
} from '../../middleware/mobileOptimization';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

describe('MobileOptimizationMiddleware', () => {
  let req: Partial<MobileOptimizedRequest>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('mobileOptimization', () => {
    it('should detect mobile user agent', () => {
      req.headers = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)' };

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.isMobile).toBe(true);
      expect(next).toHaveBeenCalled();
    });

    it('should detect non-mobile user agent', () => {
      req.headers = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.isMobile).toBe(false);
      expect(next).toHaveBeenCalled();
    });

    it('should parse fields query parameter', () => {
      req.query = { fields: 'id,name,email' };

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.fields).toEqual(['id', 'name', 'email']);
      expect(next).toHaveBeenCalled();
    });

    it('should parse include query parameter', () => {
      req.query = { include: 'customer,job' };

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.include).toEqual(['customer', 'job']);
      expect(next).toHaveBeenCalled();
    });

    it('should handle missing query parameters', () => {
      req.query = {};

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.fields).toBeUndefined();
      expect(req.include).toBeUndefined();
      expect(next).toHaveBeenCalled();
    });

    it('should trim whitespace from fields', () => {
      req.query = { fields: 'id, name , email ' };

      mobileOptimization(req as MobileOptimizedRequest, res as Response, next);

      expect(req.fields).toEqual(['id', 'name', 'email']);
    });
  });

  describe('filterResponseData', () => {
    it('should return data unchanged when no fields specified', () => {
      const data = { id: '1', name: 'Test', email: 'test@example.com' };

      const result = filterResponseData(data);

      expect(result).toEqual(data);
    });

    it('should filter object fields', () => {
      const data = { id: '1', name: 'Test', email: 'test@example.com', password: 'secret' };
      const fields = ['id', 'name'];

      const result = filterResponseData(data, fields);

      expect(result).toEqual({ id: '1', name: 'Test' });
      expect(result).not.toHaveProperty('email');
      expect(result).not.toHaveProperty('password');
    });

    it('should filter array of objects', () => {
      const data = [
        { id: '1', name: 'Test1', email: 'test1@example.com' },
        { id: '2', name: 'Test2', email: 'test2@example.com' },
      ];
      const fields = ['id', 'name'];

      const result = filterResponseData(data, fields);

      expect(result).toEqual([
        { id: '1', name: 'Test1' },
        { id: '2', name: 'Test2' },
      ]);
    });

    it('should handle nested fields', () => {
      const data = {
        id: '1',
        name: 'Test',
        customer: { id: 'c1', name: 'Customer' },
      };
      const fields = ['id', 'customer.name'];

      const result = filterResponseData(data, fields);

      expect(result).toEqual({
        id: '1',
        customer: { name: 'Customer' },
      });
    });

    it('should handle non-object data', () => {
      const data = 'string data';
      const fields = ['id'];

      const result = filterResponseData(data, fields);

      expect(result).toBe(data);
    });
  });

  describe('optimizeResponse', () => {
    it('should optimize response for mobile', () => {
      req.isMobile = true;
      req.fields = ['id', 'name'];
      const data = { id: '1', name: 'Test', email: 'test@example.com' };

      optimizeResponse(req as MobileOptimizedRequest, res as Response, next, data);

      expect(next).toHaveBeenCalled();
    });

    it('should handle non-mobile requests', () => {
      req.isMobile = false;
      const data = { id: '1', name: 'Test' };

      optimizeResponse(req as MobileOptimizedRequest, res as Response, next, data);

      expect(next).toHaveBeenCalled();
    });
  });
});

