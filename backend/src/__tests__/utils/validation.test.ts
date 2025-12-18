/**
 * Validation Utilities Tests
 * 
 * Tests for validation utility functions
 */

import {
  validateEmail,
  validatePhone,
  validateURL,
  validateId,
  validateRequired,
  validateLength,
  sanitizeString,
} from '../../utils/validation';

describe('Validation Utilities', () => {
  describe('validateEmail', () => {
    it('should validate correct email addresses', () => {
      expect(validateEmail('test@example.com')).toBe(true);
      expect(validateEmail('user.name+tag@example.co.uk')).toBe(true);
      expect(validateEmail('user123@test-domain.com')).toBe(true);
    });

    it('should reject invalid email addresses', () => {
      expect(validateEmail('invalid')).toBe(false);
      expect(validateEmail('@example.com')).toBe(false);
      expect(validateEmail('test@')).toBe(false);
      expect(validateEmail('test@.com')).toBe(false);
      expect(validateEmail('')).toBe(false);
    });
  });

  describe('validatePhone', () => {
    it('should validate correct phone numbers', () => {
      expect(validatePhone('555-1234')).toBe(true);
      expect(validatePhone('(555) 123-4567')).toBe(true);
      expect(validatePhone('555.123.4567')).toBe(true);
      expect(validatePhone('+1 555 123 4567')).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      expect(validatePhone('123')).toBe(false);
      expect(validatePhone('abc-def-ghij')).toBe(false);
      expect(validatePhone('')).toBe(false);
    });
  });

  describe('validateURL', () => {
    it('should validate correct URLs', () => {
      expect(validateURL('https://example.com')).toBe(true);
      expect(validateURL('http://test.com/path')).toBe(true);
      expect(validateURL('https://subdomain.example.com')).toBe(true);
    });

    it('should reject invalid URLs', () => {
      expect(validateURL('not-a-url')).toBe(false);
      expect(validateURL('ftp://example.com')).toBe(false);
      expect(validateURL('')).toBe(false);
    });
  });

  describe('validateId', () => {
    it('should validate correct IDs', () => {
      expect(validateId('customer-123')).toBe(true);
      expect(validateId('job-abc-def-123')).toBe(true);
      expect(validateId('test-id-1234567890')).toBe(true);
    });

    it('should reject invalid IDs', () => {
      expect(validateId('')).toBe(false);
      expect(validateId('   ')).toBe(false);
      expect(validateId('id with spaces')).toBe(false);
      expect(validateId('id\nwith\nnewlines')).toBe(false);
    });
  });

  describe('validateRequired', () => {
    it('should validate required fields', () => {
      const result = validateRequired({ name: 'Test' }, ['name']);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect missing required fields', () => {
      const result = validateRequired({}, ['name', 'email']);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('name is required');
      expect(result.errors).toContain('email is required');
    });
  });

  describe('validateLength', () => {
    it('should validate string length', () => {
      const result = validateLength('test', 1, 10, 'Field');
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect strings that are too short', () => {
      const result = validateLength('', 1, 10, 'Field');
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect strings that are too long', () => {
      const result = validateLength('a'.repeat(101), 1, 100, 'Field');
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('sanitizeString', () => {
    it('should sanitize strings', () => {
      expect(sanitizeString('  test  ', 10)).toBe('test');
      expect(sanitizeString('test\nstring', 20)).toBe('test string');
      expect(sanitizeString('test\tstring', 20)).toBe('test string');
    });

    it('should truncate long strings', () => {
      const longString = 'a'.repeat(200);
      const result = sanitizeString(longString, 100);
      expect(result.length).toBe(100);
    });

    it('should handle empty strings', () => {
      expect(sanitizeString('', 10)).toBe('');
      expect(sanitizeString('   ', 10)).toBe('');
    });
  });
});

