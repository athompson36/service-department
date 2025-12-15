/**
 * Invoice Service
 * 
 * Handles invoice calculation, generation, and business rules
 */

import prisma from '../lib/prisma';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  type: 'material' | 'labor' | 'service' | 'other';
  partId?: string;
  notes?: string;
}

export interface InvoiceCalculation {
  lineItems: InvoiceLineItem[];
  subtotal: number;
  tax: number; // Percentage
  taxAmount: number;
  total: number;
}

export interface InvoiceConfig {
  taxRate: number; // Tax percentage (e.g., 8.5 = 8.5%)
}

const DEFAULT_INVOICE_CONFIG: InvoiceConfig = {
  taxRate: 0, // No tax by default (varies by location)
};

/**
 * Calculate invoice from job materials and labor
 */
export async function calculateInvoice(
  jobId: string,
  config: Partial<InvoiceConfig> = {}
): Promise<InvoiceCalculation> {
  const invoiceConfig = { ...DEFAULT_INVOICE_CONFIG, ...config };

  // Get job with materials
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      materials: {
        include: {
          part: true,
        },
      },
    },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  // Only allow invoicing for completed jobs
  if (job.status !== 'complete' && job.status !== 'invoiced') {
    throw new Error(`Job must be completed before invoicing. Current status: ${job.status}`);
  }

  const lineItems: InvoiceLineItem[] = [];

  // Calculate material costs
  let subtotal = 0;
  for (const material of job.materials) {
    // Use unitPrice if available, otherwise unitCost
    const unitPrice = material.unitPrice
      ? parseFloat(material.unitPrice.toString())
      : material.unitCost
      ? parseFloat(material.unitCost.toString())
      : 0;

    const quantity = parseFloat(material.quantity.toString());
    const total = unitPrice * quantity;

    subtotal += total;

    lineItems.push({
      description: material.part.name,
      quantity,
      unit: material.unit || material.part.defaultUnit,
      unitPrice,
      total,
      type: 'material',
      partId: material.partId,
      notes: material.notes || undefined,
    });
  }

  // TODO: Add labor calculation when time tracking is implemented
  // For now, labor would need to be added manually or from a quote

  // Calculate tax
  const taxAmount = (subtotal * invoiceConfig.taxRate) / 100;

  // Total
  const total = subtotal + taxAmount;

  return {
    lineItems,
    subtotal,
    tax: invoiceConfig.taxRate,
    taxAmount,
    total,
  };
}

/**
 * Generate invoice number (e.g., INV24-066 or sequential like INV-001)
 */
export async function generateInvoiceNumber(jobId: string): Promise<string> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { jobNumber: true },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  // If job has a job number, use it as base (e.g., 24-066 -> INV24-066)
  if (job.jobNumber) {
    return `INV${job.jobNumber}`;
  }

  // Otherwise, generate based on year and sequence
  const year = new Date().getFullYear().toString().slice(-2);
  const existingInvoices = await prisma.invoice.count({
    where: {
      invoiceNumber: {
        startsWith: `INV${year}-`,
      },
    },
  });

  const sequence = String(existingInvoices + 1).padStart(3, '0');
  return `INV${year}-${sequence}`;
}

/**
 * Generate invoice from completed job or accepted quote
 */
export async function generateInvoice(
  jobId: string,
  options: {
    invoiceConfig?: Partial<InvoiceConfig>;
    dueDateDays?: number; // Number of days from now until due date (default 30)
    notes?: string;
    quoteId?: string; // If provided, use quote data instead of recalculating
  } = {}
): Promise<any> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      customer: true,
      billingProfile: true,
    },
  });

  if (!job) {
    throw new Error('Job not found');
  }

  let calculation: InvoiceCalculation;

  // If generating from quote, use quote data
  if (options.quoteId) {
    const quote = await prisma.quote.findUnique({
      where: { id: options.quoteId },
    });

    if (!quote) {
      throw new Error('Quote not found');
    }

    if (quote.jobId !== jobId) {
      throw new Error('Quote does not belong to this job');
    }

    if (quote.status !== 'accepted') {
      throw new Error(`Quote must be accepted before generating invoice. Current status: ${quote.status}`);
    }

    // Use quote line items and totals
    const lineItems = Array.isArray(quote.lineItemsJson)
      ? quote.lineItemsJson
      : JSON.parse(quote.lineItemsJson as string || '[]');

    calculation = {
      lineItems: lineItems.map((item: any) => ({
        description: item.description || '',
        quantity: item.quantity || 0,
        unit: item.unit || 'each',
        unitPrice: item.unitPrice || 0,
        total: item.total || 0,
        type: item.type || 'material',
        partId: item.partId,
        notes: item.notes,
      })),
      subtotal: parseFloat(quote.subtotal.toString()),
      tax: parseFloat(quote.tax.toString()),
      taxAmount: parseFloat(quote.tax.toString()),
      total: parseFloat(quote.total.toString()),
    };
  } else {
    // Calculate invoice from job materials
    calculation = await calculateInvoice(jobId, options.invoiceConfig);
  }

  // Generate invoice number
  const invoiceNumber = await generateInvoiceNumber(jobId);

  // Calculate due date (default 30 days from now)
  const dueDateDays = options.dueDateDays || 30;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + dueDateDays);

  // Create invoice record
  // Default to single-line pricing (showLineItems: false) per Rod's vision
  const invoice = await prisma.invoice.create({
    data: {
      jobId,
      billingProfileId: job.billingProfileId || undefined,
      invoiceNumber,
      status: 'draft',
      subtotal: calculation.subtotal,
      tax: calculation.taxAmount,
      total: calculation.total,
      lineItemsJson: calculation.lineItems as any,
      showLineItems: false, // Default to single-line pricing (Rod's vision)
      dueDate,
    },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
      billingProfile: true,
    },
  });

  return invoice;
}

