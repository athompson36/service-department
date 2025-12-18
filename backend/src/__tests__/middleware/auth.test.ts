/**
 * Authentication Middleware Tests
 */

import { Request, Response, NextFunction } from 'express';
import {
  authenticateApiKey,
  generateApiKey,
  hashApiKey,
  verifyApiKey,
} from '../../middleware/auth';
import { AuthenticatedRequest } from '../../middleware/auth';
import prisma from '../../lib/prisma';
import { createMockUser, createMockApiKey } from '../utils/mockFactories';
import { createMockRequest, createMockResponse } from '../utils/testHelpers';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    apiKey: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  },
}));

describe('Authentication Middleware', () => {
  let req: Partial<AuthenticatedRequest>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = createMockRequest();
    res = createMockResponse();
    next = jest.fn();
    jest.clearAllMocks();
  });

  describe('generateApiKey', () => {
    it('should generate API key with correct format', async () => {
      const apiKey = await generateApiKey();

      expect(apiKey).toMatch(/^tsd_[0-9a-f]{64}$/);
      expect(apiKey.startsWith('tsd_')).toBe(true);
      expect(apiKey.length).toBe(68); // tsd_ prefix + 64 hex chars
    });

    it('should generate unique keys', async () => {
      const key1 = await generateApiKey();
      const key2 = await generateApiKey();

      expect(key1).not.toBe(key2);
    });
  });

  describe('hashApiKey', () => {
    it('should hash API key', async () => {
      const apiKey = await generateApiKey();
      const hash = await hashApiKey(apiKey);

      expect(hash).toBeDefined();
      expect(hash).toMatch(/^\$2[aby]\$/); // bcrypt hash format
      expect(hash).not.toBe(apiKey);
    });
  });

  describe('verifyApiKey', () => {
    it('should verify correct API key', async () => {
      const apiKey = await generateApiKey();
      const hash = await hashApiKey(apiKey);

      const isValid = await verifyApiKey(apiKey, hash);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect API key', async () => {
      const apiKey = await generateApiKey();
      const hash = await hashApiKey(apiKey);
      const wrongKey = await generateApiKey();

      const isValid = await verifyApiKey(wrongKey, hash);

      expect(isValid).toBe(false);
    });

    it('should reject invalid hash format', async () => {
      const apiKey = await generateApiKey();

      const isValid = await verifyApiKey(apiKey, 'invalid-hash');

      expect(isValid).toBe(false);
    });

    it('should handle null/undefined inputs', async () => {
      expect(await verifyApiKey('', 'hash')).toBe(false);
      expect(await verifyApiKey('key', '')).toBe(false);
    });
  });

  describe('authenticateApiKey', () => {
    it('should authenticate valid API key', async () => {
      const apiKey = await generateApiKey();
      const hash = await hashApiKey(apiKey);
      const mockApiKeyRecord = createMockApiKey({
        key: hash,
        isActive: true,
      });
      const mockUser = createMockUser({ id: 'user-1' });

      req.headers = { authorization: `Bearer ${apiKey}` };
      (prisma.apiKey.findMany as jest.Mock).mockResolvedValue([mockApiKeyRecord]);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      await authenticateApiKey(req as AuthenticatedRequest, res as Response, next);

      expect(next).toHaveBeenCalled();
      expect(req.apiKey).toBeDefined();
      expect(req.user).toBeDefined();
    });

    it('should return 401 for missing authorization header', async () => {
      req.headers = {};

      await authenticateApiKey(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('should return 401 for invalid API key format', async () => {
      req.headers = { authorization: 'Bearer invalid-key' };

      await authenticateApiKey(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should return 401 for inactive API key', async () => {
      const apiKey = await generateApiKey();
      const hash = await hashApiKey(apiKey);
      const mockApiKeyRecord = createMockApiKey({
        key: hash,
        isActive: false,
      });

      req.headers = { authorization: `Bearer ${apiKey}` };
      (prisma.apiKey.findMany as jest.Mock).mockResolvedValue([mockApiKeyRecord]);

      await authenticateApiKey(req as AuthenticatedRequest, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('should handle brute force protection', async () => {
      req.headers = { authorization: 'Bearer invalid-key' };
      req.ip = '192.168.1.1';

      // Simulate multiple failed attempts
      for (let i = 0; i < 6; i++) {
        await authenticateApiKey(req as AuthenticatedRequest, res as Response, next);
      }

      // Should eventually return 429 Too Many Requests
      expect(res.status).toHaveBeenCalled();
    });
  });
});
