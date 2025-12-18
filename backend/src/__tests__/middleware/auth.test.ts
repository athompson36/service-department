/**
 * Authentication Middleware Tests
 */

import { generateApiKey, hashApiKey, verifyApiKey } from '../../middleware/auth';

describe('Authentication Middleware', () => {
  describe('generateApiKey', () => {
    it('should generate API key with correct prefix', async () => {
      const key = await generateApiKey();
      
      expect(key).toMatch(/^tsd_/);
      expect(key.length).toBeGreaterThan(35); // tsd_ + 64 hex chars
    });

    it('should generate unique keys', async () => {
      const key1 = await generateApiKey();
      const key2 = await generateApiKey();
      
      expect(key1).not.toBe(key2);
    });
  });

  describe('hashApiKey and verifyApiKey', () => {
    it('should hash and verify API key correctly', async () => {
      const key = await generateApiKey();
      const hash = await hashApiKey(key);
      
      expect(hash).not.toBe(key);
      expect(hash.length).toBeGreaterThan(50); // bcrypt hash length
      
      const isValid = await verifyApiKey(key, hash);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect keys', async () => {
      const key = await generateApiKey();
      const wrongKey = await generateApiKey();
      const hash = await hashApiKey(key);
      
      const isValid = await verifyApiKey(wrongKey, hash);
      expect(isValid).toBe(false);
    });
  });
});










