/**
 * Error Utilities Tests
 * 
 * Tests for error handling utilities
 */

import {
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  DatabaseError,
  formatErrorResponse,
  ErrorCode,
} from '../../utils/errors';

describe('Error Utilities', () => {
  describe('AppError', () => {
    it('should create an AppError with correct properties', () => {
      const error = new AppError(ErrorCode.VALIDATION_ERROR, 'Test error', 400);
      
      expect(error.message).toBe('Test error');
      expect(error.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(error.statusCode).toBe(400);
      expect(error.isOperational).toBe(true);
    });

    it('should capture stack trace', () => {
      const error = new AppError(ErrorCode.INTERNAL_ERROR, 'Test error');
      expect(error.stack).toBeDefined();
    });
  });

  describe('ValidationError', () => {
    it('should create a ValidationError with 400 status', () => {
      const error = new ValidationError('Invalid input');
      
      expect(error.message).toBe('Invalid input');
      expect(error.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(error.statusCode).toBe(400);
    });
  });

  describe('NotFoundError', () => {
    it('should create a NotFoundError with resource name', () => {
      const error = new NotFoundError('Customer', '123');
      
      expect(error.message).toBe('Customer with id 123 not found');
      expect(error.code).toBe(ErrorCode.NOT_FOUND);
      expect(error.statusCode).toBe(404);
    });

    it('should create a NotFoundError without ID', () => {
      const error = new NotFoundError('Customer');
      
      expect(error.message).toBe('Customer not found');
      expect(error.statusCode).toBe(404);
    });
  });

  describe('UnauthorizedError', () => {
    it('should create an UnauthorizedError with 401 status', () => {
      const error = new UnauthorizedError('Unauthorized access');
      
      expect(error.message).toBe('Unauthorized access');
      expect(error.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(error.statusCode).toBe(401);
    });
  });

  describe('ForbiddenError', () => {
    it('should create a ForbiddenError with 403 status', () => {
      const error = new ForbiddenError('Access forbidden');
      
      expect(error.message).toBe('Access forbidden');
      expect(error.code).toBe(ErrorCode.FORBIDDEN);
      expect(error.statusCode).toBe(403);
    });
  });

  describe('ConflictError', () => {
    it('should create a ConflictError with 409 status', () => {
      const error = new ConflictError('Resource conflict');
      
      expect(error.message).toBe('Resource conflict');
      expect(error.code).toBe(ErrorCode.CONFLICT);
      expect(error.statusCode).toBe(409);
    });
  });

  describe('DatabaseError', () => {
    it('should create a DatabaseError', () => {
      const originalError = new Error('Database connection failed');
      const error = new DatabaseError('Database operation failed', originalError);
      
      expect(error.message).toBe('Database operation failed');
      expect(error.code).toBe(ErrorCode.DATABASE_ERROR);
      expect(error.statusCode).toBe(500);
    });

    it('should include original error details in development', () => {
      process.env.NODE_ENV = 'development';
      const originalError = new Error('Database connection failed');
      const error = new DatabaseError('Database operation failed', originalError);
      
      expect(error.details).toBeDefined();
      expect(error.details?.originalError).toBe('Database connection failed');
    });
  });

  describe('formatErrorResponse', () => {
    it('should format AppError correctly', () => {
      const error = new ValidationError('Invalid input');
      const response = formatErrorResponse(error);
      
      expect(response.error).toHaveProperty('code', ErrorCode.VALIDATION_ERROR);
      expect(response.error).toHaveProperty('message', 'Invalid input');
    });

    it('should format generic Error correctly', () => {
      const error = new Error('Generic error');
      const response = formatErrorResponse(error);
      
      expect(response.error).toHaveProperty('code', ErrorCode.INTERNAL_ERROR);
      expect(response.error).toHaveProperty('message');
    });

    it('should handle Prisma duplicate error', () => {
      const error: any = new Error('Unique constraint violation');
      error.name = 'PrismaClientKnownRequestError';
      error.code = 'P2002';
      error.meta = { target: ['email'] };
      
      const response = formatErrorResponse(error);
      
      expect(response.error.code).toBe(ErrorCode.DUPLICATE);
      expect(response.error.details).toBeDefined();
    });

    it('should handle Prisma not found error', () => {
      const error: any = new Error('Record not found');
      error.name = 'PrismaClientKnownRequestError';
      error.code = 'P2025';
      
      const response = formatErrorResponse(error);
      
      expect(response.error.code).toBe(ErrorCode.NOT_FOUND);
    });
  });
});

