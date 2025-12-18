/**
 * Email Template Service Unit Tests
 */

import {
  generateQuoteEmail,
  generateInvoiceEmail,
  generateGeneralEmail,
} from '../../services/emailTemplateService';
import prisma from '../../lib/prisma';
import { createMockQuote, createMockInvoice } from '../utils/mockFactories';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    quote: {
      findUnique: jest.fn(),
    },
    invoice: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('../../services/documentService', () => ({
  generateQuoteDocument: jest.fn(),
  generateInvoiceDocument: jest.fn(),
}));

describe('EmailTemplateService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateQuoteEmail', () => {
    it('should generate quote email', async () => {
      const mockQuote = createMockQuote({
        id: 'quote-1',
        quoteNumber: 'Q25-001',
        total: 100.00,
      });

      (prisma.quote.findUnique as jest.Mock).mockResolvedValue(mockQuote);

      const result = await generateQuoteEmail('quote-1');

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('bodyHtml');
      expect(result).toHaveProperty('bodyText');
      expect(result.subject).toContain('Q25-001');
    });

    it('should include document attachment when requested', async () => {
      const mockQuote = createMockQuote({
        id: 'quote-1',
        quoteNumber: 'Q25-001',
      });

      (prisma.quote.findUnique as jest.Mock).mockResolvedValue(mockQuote);
      const { generateQuoteDocument } = require('../../services/documentService');
      generateQuoteDocument.mockResolvedValue({
        filename: 'quote.pdf',
        content: Buffer.from('test'),
        contentType: 'application/pdf',
      });

      const result = await generateQuoteEmail('quote-1', {
        includeDocument: true,
      });

      expect(result.attachments).toBeDefined();
      expect(result.attachments?.length).toBeGreaterThan(0);
    });

    it('should throw error if quote not found', async () => {
      (prisma.quote.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(generateQuoteEmail('non-existent')).rejects.toThrow('Quote not found');
    });
  });

  describe('generateInvoiceEmail', () => {
    it('should generate invoice email', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        invoiceNumber: 'INV25-001',
        total: 200.00,
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);

      const result = await generateInvoiceEmail('invoice-1');

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('bodyHtml');
      expect(result).toHaveProperty('bodyText');
      expect(result.subject).toContain('INV25-001');
    });

    it('should include document attachment when requested', async () => {
      const mockInvoice = createMockInvoice({
        id: 'invoice-1',
        invoiceNumber: 'INV25-001',
      });

      (prisma.invoice.findUnique as jest.Mock).mockResolvedValue(mockInvoice);
      const { generateInvoiceDocument } = require('../../services/documentService');
      generateInvoiceDocument.mockResolvedValue({
        filename: 'invoice.pdf',
        content: Buffer.from('test'),
        contentType: 'application/pdf',
      });

      const result = await generateInvoiceEmail('invoice-1', {
        includeDocument: true,
      });

      expect(result.attachments).toBeDefined();
    });
  });

  describe('generateGeneralEmail', () => {
    it('should generate general email', () => {
      const result = generateGeneralEmail({
        toName: 'John Doe',
        fromName: 'The Service Department',
        subject: 'Test Subject',
        body: 'Test body content',
      });

      expect(result).toHaveProperty('subject', 'Test Subject');
      expect(result).toHaveProperty('bodyHtml');
      expect(result).toHaveProperty('bodyText');
      expect(result.bodyHtml).toContain('John Doe');
      expect(result.bodyHtml).toContain('Test body content');
    });

    it('should handle missing optional fields', () => {
      const result = generateGeneralEmail({
        subject: 'Test Subject',
        body: 'Test body',
      });

      expect(result).toHaveProperty('subject');
      expect(result).toHaveProperty('bodyHtml');
    });
  });
});

