/**
 * Intake Service Unit Tests
 */

import {
  generateIntakeToken,
  generateIntakeLink,
  generateIntakeSMS,
} from '../../services/intakeService';

describe('IntakeService', () => {
  describe('generateIntakeToken', () => {
    it('should generate a unique token', () => {
      const token1 = generateIntakeToken();
      const token2 = generateIntakeToken();

      expect(token1).toBeDefined();
      expect(token2).toBeDefined();
      expect(token1).not.toBe(token2);
    });

    it('should generate valid UUID format', () => {
      const token = generateIntakeToken();
      // UUID format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      expect(token).toMatch(uuidRegex);
    });
  });

  describe('generateIntakeLink', () => {
    it('should generate correct intake link', () => {
      const baseUrl = 'https://app.example.com';
      const token = 'test-token-123';

      const link = generateIntakeLink(baseUrl, token);

      expect(link).toBe('https://app.example.com/intake/test-token-123');
    });

    it('should handle base URL with trailing slash', () => {
      const baseUrl = 'https://app.example.com/';
      const token = 'test-token-123';

      const link = generateIntakeLink(baseUrl, token);

      expect(link).toBe('https://app.example.com//intake/test-token-123');
    });
  });

  describe('generateIntakeSMS', () => {
    it('should generate SMS with customer name', () => {
      const link = 'https://app.example.com/intake/token';
      const customerName = 'John Doe';

      const sms = generateIntakeSMS(link, customerName);

      expect(sms).toContain('Hi John Doe,');
      expect(sms).toContain(link);
      expect(sms).toContain('The Service Department');
    });

    it('should generate SMS without customer name', () => {
      const link = 'https://app.example.com/intake/token';

      const sms = generateIntakeSMS(link);

      expect(sms).toContain('Hi,');
      expect(sms).toContain(link);
      expect(sms).toContain('The Service Department');
    });

    it('should include all required information', () => {
      const link = 'https://app.example.com/intake/token';

      const sms = generateIntakeSMS(link);

      expect(sms).toContain('job site address');
      expect(sms).toContain('billing address');
      expect(sms).toContain('email for invoicing');
      expect(sms).toContain('business card');
    });
  });
});

