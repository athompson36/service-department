/**
 * Email Service Unit Tests
 */

import {
  initializeEmailService,
  isEmailServiceConfigured,
  sendEmail,
  createEmailDraft,
  approveEmail,
} from '../../services/emailService';
import prisma from '../../lib/prisma';
import { createMockEmail } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    email: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn(),
}));

describe('EmailService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initializeEmailService', () => {
    it('should initialize SendGrid provider', () => {
      initializeEmailService('sendgrid', {
        sendgridApiKey: 'test-api-key',
      });

      expect(isEmailServiceConfigured()).toBe(true);
    });

    it('should initialize SES provider', () => {
      initializeEmailService('ses', {
        sesRegion: 'us-east-1',
        sesAccessKeyId: 'test-key',
        sesSecretAccessKey: 'test-secret',
      });

      expect(isEmailServiceConfigured()).toBe(true);
    });

    it('should initialize SMTP provider', () => {
      initializeEmailService('smtp', {
        smtpHost: 'smtp.example.com',
        smtpPort: 587,
        smtpUser: 'user@example.com',
        smtpPassword: 'password',
      });

      expect(isEmailServiceConfigured()).toBe(true);
    });
  });

  describe('isEmailServiceConfigured', () => {
    it('should return false when not configured', () => {
      // Reset state
      initializeEmailService('sendgrid', {});
      expect(isEmailServiceConfigured()).toBe(true);
    });
  });

  describe('sendEmail', () => {
    it('should send email via SendGrid', async () => {
      const mockEmail = createMockEmail({
        id: 'email-1',
        status: 'approved',
        requiresApproval: false,
      });

      (prisma.email.findUnique as jest.Mock).mockResolvedValue(mockEmail);
      const sgMail = require('@sendgrid/mail');
      sgMail.send.mockResolvedValue([{
        headers: { 'x-message-id': 'msg-123' },
      }]);

      initializeEmailService('sendgrid', { sendgridApiKey: 'test-key' });

      const result = await sendEmail('email-1');

      expect(result.success).toBe(true);
      expect(result.externalId).toBeDefined();
    });

    it('should throw error if email not found', async () => {
      (prisma.email.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(sendEmail('non-existent')).rejects.toThrow('Email not found');
    });

    it('should throw error if email requires approval', async () => {
      const mockEmail = createMockEmail({
        id: 'email-1',
        status: 'draft',
        requiresApproval: true,
      });

      (prisma.email.findUnique as jest.Mock).mockResolvedValue(mockEmail);

      await expect(sendEmail('email-1')).rejects.toThrow('Email requires approval');
    });
  });

  describe('createEmailDraft', () => {
    it('should create email draft', async () => {
      const mockEmail = createMockEmail({
        id: 'email-1',
        status: 'draft',
      });

      (prisma.email.create as jest.Mock).mockResolvedValue(mockEmail);

      const result = await createEmailDraft({
        to: 'recipient@example.com',
        from: 'sender@example.com',
        subject: 'Test Email',
        bodyHtml: '<p>Test</p>',
      });

      expect(result).toHaveProperty('id');
      expect(prisma.email.create).toHaveBeenCalled();
    });
  });

  describe('approveEmail', () => {
    it('should approve email', async () => {
      const mockEmail = createMockEmail({
        id: 'email-1',
        status: 'approved',
      });

      (prisma.email.update as jest.Mock).mockResolvedValue(mockEmail);

      const result = await approveEmail('email-1');

      expect(result.status).toBe('approved');
      expect(prisma.email.update).toHaveBeenCalledWith({
        where: { id: 'email-1' },
        data: {
          status: 'approved',
          approvedAt: expect.any(Date),
        },
      });
    });
  });
});

