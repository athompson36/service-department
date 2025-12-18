/**
 * Document Service Unit Tests
 */

import {
  generateQuoteHTML,
  generateInvoiceHTML,
} from '../../services/documentService';
import { createMockQuote, createMockInvoice } from '../utils/mockFactories';

describe('DocumentService', () => {
  describe('generateQuoteHTML', () => {
    it('should generate HTML for quote document', () => {
      const quote = createMockQuote({
        quoteNumber: 'Q25-001',
        subtotal: 100.00,
        tax: 10.00,
        total: 110.00,
      });

      const company = {
        name: 'Test Company',
        address: '123 Main St',
        phone: '555-1234',
        email: 'test@example.com',
      };

      const html = generateQuoteHTML({ quote, company });

      expect(html).toContain('Q25-001');
      expect(html).toContain('Test Company');
      expect(html).toContain('$110.00');
      expect(html).toContain('<!DOCTYPE html>');
    });

    it('should format currency correctly', () => {
      const quote = createMockQuote({
        quoteNumber: 'Q25-002',
        subtotal: 1234.56,
        tax: 123.46,
        total: 1358.02,
      });

      const company = { name: 'Test Company' };

      const html = generateQuoteHTML({ quote, company });

      expect(html).toContain('$1,234.56');
      expect(html).toContain('$1,358.02');
    });

    it('should handle line items', () => {
      const quote = createMockQuote({
        quoteNumber: 'Q25-003',
        lineItemsJson: JSON.stringify([
          { description: 'Test Item', quantity: 2, unitPrice: 50.00, total: 100.00 },
        ]),
      });

      const company = { name: 'Test Company' };

      const html = generateQuoteHTML({ quote, company });

      expect(html).toContain('Test Item');
      expect(html).toContain('2');
      expect(html).toContain('$50.00');
    });

    it('should handle missing optional fields', () => {
      const quote = createMockQuote({
        quoteNumber: 'Q25-004',
        lineItemsJson: '[]',
      });

      const company = { name: 'Test Company' };

      const html = generateQuoteHTML({ quote, company });

      expect(html).toBeDefined();
      expect(html.length).toBeGreaterThan(0);
    });
  });

  describe('generateInvoiceHTML', () => {
    it('should generate HTML for invoice document', () => {
      const invoice = createMockInvoice({
        invoiceNumber: 'INV25-001',
        subtotal: 200.00,
        tax: 20.00,
        total: 220.00,
      });

      const company = {
        name: 'Test Company',
        address: '123 Main St',
        phone: '555-1234',
        email: 'test@example.com',
      };

      const html = generateInvoiceHTML({ invoice, company });

      expect(html).toContain('INV25-001');
      expect(html).toContain('Test Company');
      expect(html).toContain('$220.00');
      expect(html).toContain('<!DOCTYPE html>');
    });

    it('should display due date when provided', () => {
      const invoice = createMockInvoice({
        invoiceNumber: 'INV25-002',
        dueDate: new Date('2025-12-31'),
      });

      const company = { name: 'Test Company' };

      const html = generateInvoiceHTML({ invoice, company });

      expect(html).toContain('December 31, 2025');
    });

    it('should handle paid invoices', () => {
      const invoice = createMockInvoice({
        invoiceNumber: 'INV25-003',
        status: 'paid',
        paidAt: new Date('2025-12-18'),
      });

      const company = { name: 'Test Company' };

      const html = generateInvoiceHTML({ invoice, company });

      expect(html).toContain('PAID');
    });
  });
});

