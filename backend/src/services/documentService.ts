/**
 * Document Generation Service
 * 
 * Generates PDF and HTML documents for quotes and invoices
 */

import puppeteer from 'puppeteer';
import prisma from '../lib/prisma';

export interface QuoteDocumentData {
  quote: any;
  company: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    logoUrl?: string;
  };
}

/**
 * Generate HTML for a quote document
 */
export function generateQuoteHTML(data: QuoteDocumentData): string {
  const { quote, company } = data;
  const lineItems = Array.isArray(quote.lineItemsJson) 
    ? quote.lineItemsJson 
    : JSON.parse(quote.lineItemsJson as string || '[]');

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const customer = quote.job?.customer;
  const billingProfile = quote.billingProfile;
  const job = quote.job;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Quote ${quote.quoteNumber}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      color: #333;
      background: #fff;
      padding: 40px;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      background: #fff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 2px solid #e0e0e0;
    }
    .company-info {
      flex: 1;
    }
    .company-name {
      font-size: 24px;
      font-weight: bold;
      color: #1a1a1a;
      margin-bottom: 8px;
    }
    .company-details {
      color: #666;
      font-size: 13px;
      line-height: 1.8;
    }
    .quote-info {
      text-align: right;
    }
    .quote-title {
      font-size: 32px;
      font-weight: bold;
      color: #2563eb;
      margin-bottom: 8px;
    }
    .quote-number {
      font-size: 16px;
      color: #666;
      margin-bottom: 4px;
    }
    .quote-date {
      font-size: 13px;
      color: #999;
    }
    .section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
      margin-bottom: 8px;
    }
    .bill-to {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-bottom: 30px;
    }
    .address-block {
      line-height: 1.8;
    }
    .address-name {
      font-weight: 600;
      margin-bottom: 4px;
    }
    .line-items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .line-items thead {
      background: #f8f9fa;
      border-bottom: 2px solid #e0e0e0;
    }
    .line-items th {
      text-align: left;
      padding: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
    }
    .line-items td {
      padding: 12px;
      border-bottom: 1px solid #f0f0f0;
    }
    .line-items tbody tr:hover {
      background: #fafafa;
    }
    .line-items .description {
      font-weight: 500;
    }
    .line-items .quantity,
    .line-items .unit-price,
    .line-items .total {
      text-align: right;
    }
    .totals {
      margin-top: 20px;
      margin-left: auto;
      width: 300px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }
    .total-row.total-final {
      border-top: 2px solid #e0e0e0;
      border-bottom: none;
      padding-top: 12px;
      margin-top: 8px;
      font-size: 18px;
      font-weight: bold;
      color: #1a1a1a;
    }
    .total-label {
      font-weight: 500;
    }
    .notes {
      margin-top: 30px;
      padding: 20px;
      background: #f8f9fa;
      border-radius: 4px;
      font-size: 13px;
      line-height: 1.8;
    }
    .notes-title {
      font-weight: 600;
      margin-bottom: 8px;
      color: #333;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .status-draft {
      background: #f0f0f0;
      color: #666;
    }
    .status-approved {
      background: #d1fae5;
      color: #065f46;
    }
    .status-sent {
      background: #dbeafe;
      color: #1e40af;
    }
    .status-accepted {
      background: #d1fae5;
      color: #065f46;
    }
    .status-rejected {
      background: #fee2e2;
      color: #991b1b;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      text-align: center;
      font-size: 12px;
      color: #999;
    }
    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="company-info">
        <div class="company-name">${company.name || 'The Service Department'}</div>
        ${company.address ? `<div class="company-details">${company.address}</div>` : ''}
        ${company.phone ? `<div class="company-details">Phone: ${company.phone}</div>` : ''}
        ${company.email ? `<div class="company-details">Email: ${company.email}</div>` : ''}
      </div>
      <div class="quote-info">
        <div class="quote-title">QUOTE</div>
        <div class="quote-number">${quote.quoteNumber}</div>
        <div class="quote-date">${formatDate(quote.createdAt)}</div>
        ${quote.expiresAt ? `<div class="quote-date" style="margin-top: 4px;">Expires: ${formatDate(quote.expiresAt)}</div>` : ''}
        <div style="margin-top: 12px;">
          <span class="status-badge status-${quote.status}">${quote.status.replace('_', ' ')}</span>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="bill-to">
        <div>
          <div class="section-title">Bill To</div>
          <div class="address-block">
            <div class="address-name">${billingProfile?.billingName || customer?.name || 'N/A'}</div>
            ${billingProfile?.billingAddressLine1 ? `<div>${billingProfile.billingAddressLine1}</div>` : ''}
            ${billingProfile?.billingAddressLine2 ? `<div>${billingProfile.billingAddressLine2}</div>` : ''}
            ${billingProfile?.city && billingProfile?.state && billingProfile?.postalCode
              ? `<div>${billingProfile.city}, ${billingProfile.state} ${billingProfile.postalCode}</div>`
              : ''}
            ${billingProfile?.billingEmail ? `<div>${billingProfile.billingEmail}</div>` : ''}
            ${billingProfile?.billingPhone ? `<div>${billingProfile.billingPhone}</div>` : ''}
          </div>
        </div>
        <div>
          <div class="section-title">Job Site</div>
          <div class="address-block">
            ${job?.jobSiteAddressLine1 ? `<div>${job.jobSiteAddressLine1}</div>` : ''}
            ${job?.jobSiteAddressLine2 ? `<div>${job.jobSiteAddressLine2}</div>` : ''}
            ${job?.city && job?.state && job?.postalCode
              ? `<div>${job.city}, ${job.state} ${job.postalCode}</div>`
              : ''}
            ${job?.contactName ? `<div style="margin-top: 8px;"><strong>Contact:</strong> ${job.contactName}</div>` : ''}
            ${job?.contactPhone ? `<div><strong>Phone:</strong> ${job.contactPhone}</div>` : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      ${quote.showLineItems ? `
        <!-- Detailed line items view (for internal/admin use) -->
        <table class="line-items">
          <thead>
            <tr>
              <th>Description</th>
              <th class="quantity">Qty</th>
              <th class="unit-price">Unit Price</th>
              <th class="total">Total</th>
            </tr>
          </thead>
          <tbody>
            ${lineItems.map((item: any) => `
              <tr>
                <td class="description">${item.description || 'N/A'}</td>
                <td class="quantity">${item.quantity || 0} ${item.unit || ''}</td>
                <td class="unit-price">${formatCurrency(item.unitPrice || 0)}</td>
                <td class="total">${formatCurrency(item.total || 0)}</td>
              </tr>
            `).join('')}
            ${quote.materialMarkup && quote.materialMarkup > 0 ? `
              <tr style="background: #f8f9fa;">
                <td colspan="3" style="text-align: right; padding-right: 12px; font-weight: 500;">
                  Material Markup (${quote.materialMarkup}%)
                </td>
                <td class="total">${formatCurrency(parseFloat(quote.subtotal.toString()) * (quote.materialMarkup / 100))}</td>
              </tr>
            ` : ''}
            ${quote.laborTotal && parseFloat(quote.laborTotal.toString()) > 0 ? `
              <tr>
                <td class="description">Labor</td>
                <td class="quantity">${quote.laborHours || 0} hrs</td>
                <td class="unit-price">${formatCurrency(parseFloat(quote.laborRate?.toString() || '0'))}</td>
                <td class="total">${formatCurrency(parseFloat(quote.laborTotal.toString()))}</td>
              </tr>
            ` : ''}
            ${quote.serviceFee && parseFloat(quote.serviceFee.toString()) > 0 ? `
              <tr>
                <td class="description" colspan="3">Service Fee</td>
                <td class="total">${formatCurrency(parseFloat(quote.serviceFee.toString()))}</td>
              </tr>
            ` : ''}
            ${quote.minimumCharge && parseFloat(quote.minimumCharge.toString()) > 0 ? `
              <tr>
                <td class="description" colspan="3">Minimum Charge</td>
                <td class="total">${formatCurrency(parseFloat(quote.minimumCharge.toString()))}</td>
              </tr>
            ` : ''}
          </tbody>
        </table>

        <div class="totals">
          <div class="total-row">
            <span class="total-label">Subtotal</span>
            <span>${formatCurrency(parseFloat(quote.subtotal.toString()))}</span>
          </div>
          ${quote.tax && parseFloat(quote.tax.toString()) > 0 ? `
            <div class="total-row">
              <span class="total-label">Tax</span>
              <span>${formatCurrency(parseFloat(quote.tax.toString()))}</span>
            </div>
          ` : ''}
          <div class="total-row total-final">
            <span class="total-label">Total</span>
            <span>${formatCurrency(parseFloat(quote.total.toString()))}</span>
          </div>
        </div>
      ` : `
        <!-- Single-line pricing view (Rod's vision - customer-facing) -->
        <div style="text-align: center; padding: 40px 20px; background: #f8f9fa; border-radius: 8px; margin-bottom: 20px;">
          <div style="font-size: 14px; color: #666; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
            Completed Project Cost
          </div>
          <div style="font-size: 48px; font-weight: bold; color: #1a1a1a;">
            ${formatCurrency(parseFloat(quote.total.toString()))}
          </div>
          ${quote.tax && parseFloat(quote.tax.toString()) > 0 ? `
            <div style="font-size: 12px; color: #999; margin-top: 8px;">
              Includes tax
            </div>
          ` : ''}
        </div>
        <div style="text-align: center; font-size: 12px; color: #666; font-style: italic;">
          Detailed breakdown available upon request
        </div>
      `}
    </div>

    ${quote.notes || quote.aiInterpretationJson ? `
      <div class="notes">
        ${quote.notes ? `
          <div class="notes-title">Notes</div>
          <div>${quote.notes.replace(/\n/g, '<br>')}</div>
        ` : ''}
        ${quote.aiInterpretationJson ? `
          <div class="notes-title" style="margin-top: ${quote.notes ? '16px' : '0'};">
            AI-Generated Scope Analysis
          </div>
          <div style="margin-top: 8px;">
            ${typeof quote.aiInterpretationJson === 'string' 
              ? JSON.parse(quote.aiInterpretationJson).scope || ''
              : (quote.aiInterpretationJson as any)?.scope || ''}
          </div>
        ` : ''}
      </div>
    ` : ''}

    <div class="footer">
      <div>Thank you for your business!</div>
      <div style="margin-top: 4px;">This quote is valid for 30 days unless otherwise specified.</div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate PDF from HTML
 */
export async function generatePDFFromHTML(html: string): Promise<Buffer> {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    
    const pdf = await page.pdf({
      format: 'Letter',
      printBackground: true,
      margin: {
        top: '0.5in',
        right: '0.5in',
        bottom: '0.5in',
        left: '0.5in',
      },
    });

    return Buffer.from(pdf);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

/**
 * Generate quote document (HTML or PDF)
 */
export async function generateQuoteDocument(
  quoteId: string,
  format: 'html' | 'pdf' = 'pdf',
  companyInfo?: Partial<QuoteDocumentData['company']>
): Promise<{ content: string | Buffer; contentType: string; filename: string }> {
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

  const company: QuoteDocumentData['company'] = {
    name: companyInfo?.name || 'The Service Department',
    address: companyInfo?.address,
    phone: companyInfo?.phone,
    email: companyInfo?.email,
    logoUrl: companyInfo?.logoUrl,
  };

  const html = generateQuoteHTML({ quote, company });

  if (format === 'html') {
    return {
      content: html,
      contentType: 'text/html',
      filename: `quote-${quote.quoteNumber}.html`,
    };
  }

  const pdf = await generatePDFFromHTML(html);
  return {
    content: pdf,
    contentType: 'application/pdf',
    filename: `quote-${quote.quoteNumber}.pdf`,
  };
}

/**
 * Generate HTML for an invoice document
 */
export function generateInvoiceHTML(data: { invoice: any; company: QuoteDocumentData['company'] }): string {
  const { invoice, company } = data;
  const lineItems = Array.isArray(invoice.lineItemsJson) 
    ? invoice.lineItemsJson 
    : JSON.parse(invoice.lineItemsJson as string || '[]');

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const customer = invoice.job?.customer;
  const billingProfile = invoice.billingProfile;
  const job = invoice.job;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${invoice.invoiceNumber}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      color: #333;
      background: #fff;
      padding: 40px;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      background: #fff;
    }
    .header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 2px solid #e0e0e0;
    }
    .company-info {
      flex: 1;
    }
    .company-name {
      font-size: 24px;
      font-weight: bold;
      color: #1a1a1a;
      margin-bottom: 8px;
    }
    .company-details {
      color: #666;
      font-size: 13px;
      line-height: 1.8;
    }
    .invoice-info {
      text-align: right;
    }
    .invoice-title {
      font-size: 32px;
      font-weight: bold;
      color: #2563eb;
      margin-bottom: 8px;
    }
    .invoice-number {
      font-size: 16px;
      color: #666;
      margin-bottom: 4px;
    }
    .invoice-date {
      font-size: 13px;
      color: #999;
    }
    .section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
      margin-bottom: 8px;
    }
    .bill-to {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-bottom: 30px;
    }
    .address-block {
      line-height: 1.8;
    }
    .address-name {
      font-weight: 600;
      margin-bottom: 4px;
    }
    .line-items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .line-items thead {
      background: #f8f9fa;
      border-bottom: 2px solid #e0e0e0;
    }
    .line-items th {
      text-align: left;
      padding: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #666;
    }
    .line-items td {
      padding: 12px;
      border-bottom: 1px solid #f0f0f0;
    }
    .line-items tbody tr:hover {
      background: #fafafa;
    }
    .line-items .description {
      font-weight: 500;
    }
    .line-items .quantity,
    .line-items .unit-price,
    .line-items .total {
      text-align: right;
    }
    .totals {
      margin-top: 20px;
      margin-left: auto;
      width: 300px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }
    .total-row.total-final {
      border-top: 2px solid #e0e0e0;
      border-bottom: none;
      padding-top: 12px;
      margin-top: 8px;
      font-size: 18px;
      font-weight: bold;
      color: #1a1a1a;
    }
    .total-label {
      font-weight: 500;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .status-draft {
      background: #f0f0f0;
      color: #666;
    }
    .status-sent {
      background: #dbeafe;
      color: #1e40af;
    }
    .status-paid {
      background: #d1fae5;
      color: #065f46;
    }
    .status-void {
      background: #fee2e2;
      color: #991b1b;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      text-align: center;
      font-size: 12px;
      color: #999;
    }
    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="company-info">
        <div class="company-name">${company.name || 'The Service Department'}</div>
        ${company.address ? `<div class="company-details">${company.address}</div>` : ''}
        ${company.phone ? `<div class="company-details">Phone: ${company.phone}</div>` : ''}
        ${company.email ? `<div class="company-details">Email: ${company.email}</div>` : ''}
      </div>
      <div class="invoice-info">
        <div class="invoice-title">INVOICE</div>
        <div class="invoice-number">${invoice.invoiceNumber}</div>
        <div class="invoice-date">${formatDate(invoice.issuedAt || invoice.createdAt)}</div>
        ${invoice.dueDate ? `<div class="invoice-date" style="margin-top: 4px;">Due: ${formatDate(invoice.dueDate)}</div>` : ''}
        <div style="margin-top: 12px;">
          <span class="status-badge status-${invoice.status}">${invoice.status}</span>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="bill-to">
        <div>
          <div class="section-title">Bill To</div>
          <div class="address-block">
            <div class="address-name">${billingProfile?.billingName || customer?.name || 'N/A'}</div>
            ${billingProfile?.billingAddressLine1 ? `<div>${billingProfile.billingAddressLine1}</div>` : ''}
            ${billingProfile?.billingAddressLine2 ? `<div>${billingProfile.billingAddressLine2}</div>` : ''}
            ${billingProfile?.city && billingProfile?.state && billingProfile?.postalCode
              ? `<div>${billingProfile.city}, ${billingProfile.state} ${billingProfile.postalCode}</div>`
              : ''}
            ${billingProfile?.billingEmail ? `<div>${billingProfile.billingEmail}</div>` : ''}
            ${billingProfile?.billingPhone ? `<div>${billingProfile.billingPhone}</div>` : ''}
          </div>
        </div>
        <div>
          <div class="section-title">Job Site</div>
          <div class="address-block">
            ${job?.jobSiteAddressLine1 ? `<div>${job.jobSiteAddressLine1}</div>` : ''}
            ${job?.jobSiteAddressLine2 ? `<div>${job.jobSiteAddressLine2}</div>` : ''}
            ${job?.city && job?.state && job?.postalCode
              ? `<div>${job.city}, ${job.state} ${job.postalCode}</div>`
              : ''}
            ${job?.contactName ? `<div style="margin-top: 8px;"><strong>Contact:</strong> ${job.contactName}</div>` : ''}
            ${job?.contactPhone ? `<div><strong>Phone:</strong> ${job.contactPhone}</div>` : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      ${invoice.showLineItems ? `
        <!-- Detailed line items view (for internal/admin use) -->
        <table class="line-items">
          <thead>
            <tr>
              <th>Description</th>
              <th class="quantity">Qty</th>
              <th class="unit-price">Unit Price</th>
              <th class="total">Total</th>
            </tr>
          </thead>
          <tbody>
            ${lineItems.map((item: any) => `
              <tr>
                <td class="description">${item.description || 'N/A'}</td>
                <td class="quantity">${item.quantity || 0} ${item.unit || ''}</td>
                <td class="unit-price">${formatCurrency(item.unitPrice || 0)}</td>
                <td class="total">${formatCurrency(item.total || 0)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <div class="total-row">
            <span class="total-label">Subtotal</span>
            <span>${formatCurrency(parseFloat(invoice.subtotal.toString()))}</span>
          </div>
          ${invoice.tax && parseFloat(invoice.tax.toString()) > 0 ? `
            <div class="total-row">
              <span class="total-label">Tax</span>
              <span>${formatCurrency(parseFloat(invoice.tax.toString()))}</span>
            </div>
          ` : ''}
          <div class="total-row total-final">
            <span class="total-label">Total</span>
            <span>${formatCurrency(parseFloat(invoice.total.toString()))}</span>
          </div>
        </div>
      ` : `
        <!-- Single-line pricing view (Rod's vision - customer-facing) -->
        <div style="text-align: center; padding: 40px 20px; background: #f8f9fa; border-radius: 8px; margin-bottom: 20px;">
          <div style="font-size: 14px; color: #666; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
            Completed Project Cost
          </div>
          <div style="font-size: 48px; font-weight: bold; color: #1a1a1a;">
            ${formatCurrency(parseFloat(invoice.total.toString()))}
          </div>
          ${invoice.tax && parseFloat(invoice.tax.toString()) > 0 ? `
            <div style="font-size: 12px; color: #999; margin-top: 8px;">
              Includes tax
            </div>
          ` : ''}
        </div>
        <div style="text-align: center; font-size: 12px; color: #666; font-style: italic;">
          Detailed breakdown available upon request
        </div>
      `}
    </div>

    <div class="footer">
      <div>Thank you for your business!</div>
      ${invoice.dueDate ? `<div style="margin-top: 4px;">Payment due by ${formatDate(invoice.dueDate)}</div>` : ''}
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate invoice document (HTML or PDF)
 */
export async function generateInvoiceDocument(
  invoiceId: string,
  format: 'html' | 'pdf' = 'pdf',
  companyInfo?: Partial<QuoteDocumentData['company']>
): Promise<{ content: string | Buffer; contentType: string; filename: string }> {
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

  const company: QuoteDocumentData['company'] = {
    name: companyInfo?.name || 'The Service Department',
    address: companyInfo?.address,
    phone: companyInfo?.phone,
    email: companyInfo?.email,
    logoUrl: companyInfo?.logoUrl,
  };

  const html = generateInvoiceHTML({ invoice, company });

  if (format === 'html') {
    return {
      content: html,
      contentType: 'text/html',
      filename: `invoice-${invoice.invoiceNumber}.html`,
    };
  }

  const pdf = await generatePDFFromHTML(html);
  return {
    content: pdf,
    contentType: 'application/pdf',
    filename: `invoice-${invoice.invoiceNumber}.pdf`,
  };
}

