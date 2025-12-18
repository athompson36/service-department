/**
 * SMS Service Unit Tests
 */

import {
  initializeSMSService,
  isSMSServiceConfigured,
  sendSMS,
} from '../../services/smsService';

// Mock Twilio
jest.mock('twilio', () => {
  return jest.fn(() => ({
    messages: {
      create: jest.fn(),
    },
  }));
});

describe('SMSService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset service state
    jest.resetModules();
  });

  describe('initializeSMSService', () => {
    it('should initialize SMS service with valid credentials', () => {
      initializeSMSService('test-account-sid', 'test-auth-token', '+1234567890');

      expect(isSMSServiceConfigured()).toBe(true);
    });

    it('should not initialize without credentials', () => {
      initializeSMSService('', '', '');

      // Service should not be configured
      expect(isSMSServiceConfigured()).toBe(false);
    });
  });

  describe('isSMSServiceConfigured', () => {
    it('should return false when not configured', () => {
      // Service not initialized
      expect(isSMSServiceConfigured()).toBe(false);
    });
  });

  describe('sendSMS', () => {
    it('should send SMS successfully', async () => {
      initializeSMSService('test-sid', 'test-token', '+1234567890');
      
      const twilio = require('twilio');
      const mockClient = twilio();
      mockClient.messages.create.mockResolvedValue({
        sid: 'SM1234567890',
      });

      const result = await sendSMS('+1987654321', 'Test message');

      expect(result.success).toBe(true);
      expect(result.messageSid).toBe('SM1234567890');
    });

    it('should throw error if service not configured', async () => {
      await expect(sendSMS('+1987654321', 'Test message')).rejects.toThrow(
        'SMS service is not configured'
      );
    });

    it('should handle send errors gracefully', async () => {
      initializeSMSService('test-sid', 'test-token', '+1234567890');
      
      const twilio = require('twilio');
      const mockClient = twilio();
      mockClient.messages.create.mockRejectedValue(new Error('Twilio API error'));

      const result = await sendSMS('+1987654321', 'Test message');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });
});

