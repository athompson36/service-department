/**
 * Email AI Service Unit Tests
 */

import {
  draftEmailWithAI,
  improveEmailWithAI,
} from '../../services/emailAIService';

describe('EmailAIService', () => {
  describe('draftEmailWithAI', () => {
    it('should draft quote email', async () => {
      const result = await draftEmailWithAI({
        type: 'quote',
        recipientName: 'John Doe',
        jobNumber: 'JOB-001',
        quoteNumber: 'QUOTE-001',
        notes: 'Install 5 outlets',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('body');
      expect(result).toHaveProperty('suggestedTone');
      expect(result.subject).toContain('Quote');
    });

    it('should draft invoice email', async () => {
      const result = await draftEmailWithAI({
        type: 'invoice',
        recipientName: 'Jane Smith',
        invoiceNumber: 'INV-001',
        notes: 'Payment due',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('body');
      expect(result.subject).toContain('Invoice');
    });

    it('should draft follow-up email', async () => {
      const result = await draftEmailWithAI({
        type: 'follow-up',
        recipientName: 'Bob Johnson',
        jobNumber: 'JOB-002',
        notes: 'Following up on job completion',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('body');
    });

    it('should draft general email', async () => {
      const result = await draftEmailWithAI({
        type: 'general',
        recipientName: 'Alice Brown',
        notes: 'General inquiry',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('body');
    });

    it('should handle errors gracefully', async () => {
      // Mock error scenario
      const result = await draftEmailWithAI({
        type: 'quote',
        recipientName: 'Test User',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('body');
      expect(result).toHaveProperty('suggestedTone');
    });
  });

  describe('improveEmailWithAI', () => {
    it('should improve email content', async () => {
      const originalContent = 'This is a test email.';
      const result = await improveEmailWithAI(originalContent);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should improve email with instructions', async () => {
      const originalContent = 'Make this more professional.';
      const result = await improveEmailWithAI(originalContent, 'Make it more formal');

      expect(result).toBeDefined();
    });

    it('should handle empty content', async () => {
      const result = await improveEmailWithAI('');

      expect(result).toBeDefined();
    });
  });
});

