/**
 * Email Template Service
 * 
 * Handles email template generation for quotes, invoices, and general communications
 */

import prisma from '../lib/prisma';
import { generateQuoteDocument } from './documentService';
import { generateInvoiceDocument } from './documentService';

export interface TemplateVariables {
  [key: string]: any;
}

/**
 * Generate quote email template
 */
export async function generateQuoteEmail(
  quoteId: string,
  options: {
    includeDocument?: boolean;
    documentFormat?: 'pdf' | 'html';
    companyInfo?: any;
  } = {}
): Promise<{
  subject: string;
  bodyHtml: string;
  bodyText: string;
  attachments?: Array<{ filename: string; content: Buffer | string; contentType: string }>;
}> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
      billingProfile: true,
    },
  });

  if (!quote) {
    throw new Error('Quote not found');
  }

  const customerName = quote.billingProfile?.billingName || quote.job.customer.name;
  const subject = `Quote ${quote.quoteNumber} - The Service Department`;

  // Generate document if requested
  let attachments: Array<{ filename: string; content: Buffer | string; contentType: string }> | undefined;
  if (options.includeDocument) {
    const format = options.documentFormat || 'pdf';
    const document = await generateQuoteDocument(quoteId, format, options.companyInfo);
    attachments = [
      {
        filename: document.filename,
        content: document.content,
        contentType: document.contentType,
      },
    ];
  }

  const bodyHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #0056b3; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
        .button { display: inline-block; padding: 10px 20px; background-color: #0056b3; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>The Service Department</h1>
        </div>
        <div class="content">
          <p>Dear ${customerName},</p>
          <p>Thank you for your interest in our services. Please find attached your quote ${quote.quoteNumber}.</p>
          <p>Quote Total: $${parseFloat(quote.total.toString()).toFixed(2)}</p>
          ${quote.expiresAt ? `<p>This quote expires on ${new Date(quote.expiresAt).toLocaleDateString()}.</p>` : ''}
          <p>If you have any questions or would like to proceed, please don't hesitate to contact us.</p>
          <p>Best regards,<br>The Service Department</p>
        </div>
        <div class="footer">
          <p>This is an automated email. Please do not reply directly to this message.</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();

  const bodyText = `
Dear ${customerName},

Thank you for your interest in our services. Please find attached your quote ${quote.quoteNumber}.
Quote Total: $${parseFloat(quote.total.toString()).toFixed(2)}
${quote.expiresAt ? `This quote expires on ${new Date(quote.expiresAt).toLocaleDateString()}.\n` : ''}

If you have any questions or would like to proceed, please don't hesitate to contact us.

Best regards,
The Service Department
  `.trim();

  return {
    subject,
    bodyHtml,
    bodyText,
    attachments,
  };
}

/**
 * Generate invoice email template
 */
export async function generateInvoiceEmail(
  invoiceId: string,
  options: {
    includeDocument?: boolean;
    documentFormat?: 'pdf' | 'html';
    companyInfo?: any;
  } = {}
): Promise<{
  subject: string;
  bodyHtml: string;
  bodyText: string;
  attachments?: Array<{ filename: string; content: Buffer | string; contentType: string }>;
}> {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
      billingProfile: true,
    },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  const customerName = invoice.billingProfile?.billingName || invoice.job.customer.name;
  const subject = `Invoice ${invoice.invoiceNumber} - The Service Department`;

  // Generate document if requested
  let attachments: Array<{ filename: string; content: Buffer | string; contentType: string }> | undefined;
  if (options.includeDocument) {
    const format = options.documentFormat || 'pdf';
    const document = await generateInvoiceDocument(invoiceId, format, options.companyInfo);
    attachments = [
      {
        filename: document.filename,
        content: document.content,
        contentType: document.contentType,
      },
    ];
  }

  const bodyHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #0056b3; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
        .button { display: inline-block; padding: 10px 20px; background-color: #0056b3; color: white; text-decoration: none; border-radius: 5px; margin: 10px 0; }
        .amount { font-size: 24px; font-weight: bold; color: #0056b3; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>The Service Department</h1>
        </div>
        <div class="content">
          <p>Dear ${customerName},</p>
          <p>Please find attached invoice ${invoice.invoiceNumber} for your records.</p>
          <p class="amount">Amount Due: $${parseFloat(invoice.total.toString()).toFixed(2)}</p>
          ${invoice.dueDate ? `<p><strong>Due Date:</strong> ${new Date(invoice.dueDate).toLocaleDateString()}</p>` : ''}
          ${invoice.paymentLinksJson ? '<p>You can pay online using the link in the attached invoice.</p>' : ''}
          <p>If you have any questions about this invoice, please contact us.</p>
          <p>Thank you for your business!</p>
          <p>Best regards,<br>The Service Department</p>
        </div>
        <div class="footer">
          <p>This is an automated email. Please do not reply directly to this message.</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();

  const bodyText = `
Dear ${customerName},

Please find attached invoice ${invoice.invoiceNumber} for your records.

Amount Due: $${parseFloat(invoice.total.toString()).toFixed(2)}
${invoice.dueDate ? `Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}\n` : ''}
${invoice.paymentLinksJson ? 'You can pay online using the link in the attached invoice.\n' : ''}

If you have any questions about this invoice, please contact us.

Thank you for your business!

Best regards,
The Service Department
  `.trim();

  return {
    subject,
    bodyHtml,
    bodyText,
    attachments,
  };
}

/**
 * Generate general email template
 */
export function generateGeneralEmail(
  template: string,
  variables: TemplateVariables
): {
  subject: string;
  bodyHtml: string;
  bodyText: string;
} {
  // Simple template replacement
  let subject = template.includes('{{subject}}')
    ? template.split('{{subject}}')[1].split('{{/subject}}')[0]
    : 'Message from The Service Department';

  let bodyHtml = template;
  let bodyText = template;

  // Replace variables
  for (const [key, value] of Object.entries(variables)) {
    const regex = new RegExp(`{{${key}}}`, 'g');
    bodyHtml = bodyHtml.replace(regex, String(value));
    bodyText = bodyText.replace(regex, String(value));
  }

  // Remove template tags
  bodyHtml = bodyHtml.replace(/{{[^}]+}}/g, '');
  bodyText = bodyText.replace(/{{[^}]+}}/g, '');

  return {
    subject,
    bodyHtml,
    bodyText,
  };
}

