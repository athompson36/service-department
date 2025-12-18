/**
 * Test Helpers
 * 
 * Utility functions for writing tests
 */

import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth';

/**
 * Create a mock Express request
 */
export function createMockRequest(overrides: Partial<Request> = {}): Partial<Request> {
  return {
    method: 'GET',
    path: '/test',
    url: '/test',
    headers: {},
    body: {},
    query: {},
    params: {},
    ip: '127.0.0.1',
    get: jest.fn(),
    ...overrides,
  } as Partial<Request>;
}

/**
 * Create a mock Express response
 */
export function createMockResponse(): Partial<Response> {
  const res: any = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
    write: jest.fn().mockReturnThis(),
    end: jest.fn().mockReturnThis(),
    headersSent: false,
  };
  return res;
}

/**
 * Create a mock authenticated request
 */
export function createMockAuthenticatedRequest(
  user: { id: string; email?: string; role?: string } = { id: 'test-user-id' },
  overrides: Partial<AuthenticatedRequest> = {}
): Partial<AuthenticatedRequest> {
  return {
    ...createMockRequest(overrides),
    user,
  } as Partial<AuthenticatedRequest>;
}

/**
 * Wait for a specified number of milliseconds
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a test database ID
 */
export function createTestId(prefix: string = 'test'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

/**
 * Expect error response format
 */
export function expectErrorResponse(body: any, code?: string, statusCode?: number) {
  expect(body).toHaveProperty('error');
  expect(body.error).toHaveProperty('code');
  expect(body.error).toHaveProperty('message');
  
  if (code) {
    expect(body.error.code).toBe(code);
  }
  
  if (statusCode) {
    // Status code is checked separately via .expect(statusCode)
  }
}

/**
 * Expect success response format
 */
export function expectSuccessResponse(body: any, dataProperty: string = 'data') {
  expect(body).toHaveProperty(dataProperty);
}

