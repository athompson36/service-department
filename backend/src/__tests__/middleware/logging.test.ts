/**
 * Logging Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import { requestLogger, errorLogger, LoggedRequest } from '../../middleware/logging';
import { AuthenticatedRequest } from '../../middleware/auth';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

// Mock console methods
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

describe('Logging Middleware', () => {
  let req: Partial<LoggedRequest>;
  let res: Partial<Response>;
  let next: NextFunction;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('requestLogger', () => {
    it('should generate request ID', () => {
      requestLogger(req as LoggedRequest, res as Response, next);

      expect(req.requestId).toBeDefined();
      expect(req.requestId).toMatch(/^req_\d+_[a-z0-9]+$/);
    });

    it('should set start time', () => {
      requestLogger(req as LoggedRequest, res as Response, next);

      expect(req.startTime).toBeDefined();
      expect(typeof req.startTime).toBe('number');
    });

    it('should log request information', () => {
      requestLogger(req as LoggedRequest, res as Response, next);

      expect(consoleLogSpy).toHaveBeenCalled();
      const logCall = consoleLogSpy.mock.calls[0][1];
      expect(logCall).toHaveProperty('requestId');
      expect(logCall).toHaveProperty('method', req.method);
      expect(logCall).toHaveProperty('path', req.path);
    });

    it('should include API key ID if authenticated', () => {
      (req as AuthenticatedRequest).apiKey = { id: 'api-key-123' } as any;
      
      requestLogger(req as LoggedRequest, res as Response, next);

      const logCall = consoleLogSpy.mock.calls[0][1];
      expect(logCall).toHaveProperty('apiKeyId', 'api-key-123');
    });

    it('should log response when finished', (done) => {
      requestLogger(req as LoggedRequest, res as Response, next);

      // Simulate response finish
      setTimeout(() => {
        (res as any).emit('finish');
        
        setTimeout(() => {
          expect(consoleLogSpy).toHaveBeenCalledTimes(2); // Request + Response
          done();
        }, 10);
      }, 10);
    });

    it('should log error status codes', (done) => {
      requestLogger(req as LoggedRequest, res as Response, next);
      (res as any).statusCode = 500;

      setTimeout(() => {
        (res as any).emit('finish');
        
        setTimeout(() => {
          expect(consoleErrorSpy).toHaveBeenCalled();
          done();
        }, 10);
      }, 10);
    });

    it('should call next', () => {
      requestLogger(req as LoggedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
    });
  });

  describe('errorLogger', () => {
    it('should log error information', () => {
      const error = new Error('Test error');
      
      errorLogger(error, req as LoggedRequest, res as Response, next);

      expect(consoleErrorSpy).toHaveBeenCalled();
      const logCall = consoleErrorSpy.mock.calls[0][1];
      expect(logCall).toHaveProperty('error');
      expect(logCall.error).toHaveProperty('name', 'Error');
      expect(logCall.error).toHaveProperty('message', 'Test error');
    });

    it('should include stack trace in development', () => {
      process.env.NODE_ENV = 'development';
      const error = new Error('Test error');
      
      errorLogger(error, req as LoggedRequest, res as Response, next);

      const logCall = consoleErrorSpy.mock.calls[0][1];
      expect(logCall.error).toHaveProperty('stack');
    });

    it('should not include stack trace in production', () => {
      process.env.NODE_ENV = 'production';
      const error = new Error('Test error');
      
      errorLogger(error, req as LoggedRequest, res as Response, next);

      const logCall = consoleErrorSpy.mock.calls[0][1];
      expect(logCall.error.stack).toBeUndefined();
    });

    it('should call next with error', () => {
      const error = new Error('Test error');
      
      errorLogger(error, req as LoggedRequest, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});

