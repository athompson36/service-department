/**
 * Receipt Service
 * Handles receipt upload, OCR extraction, categorization, and assignment
 */

import prisma from '../lib/prisma';
import { executeAgentTask } from './aiAgentService';
import { categorizeTransaction } from './bookkeepingService';
import { categorizeTaxExpense } from './taxService';
import fs from 'fs';
import path from 'path';

export interface ExtractedReceiptData {
  merchant: string;
  date: string;
  total: number;
  subtotal?: number;
  tax?: number;
  items?: Array<{
    description: string;
    quantity?: number;
    price: number;
    total: number;
  }>;
  paymentMethod?: string;
  receiptNumber?: string;
  address?: string;
  phone?: string;
  email?: string;
}

export interface ReceiptCategorization {
  category: string;
  accountCode: string;
  taxDeductible: boolean;
  notes?: string;
}

/**
 * Extract receipt data from image using OCR and AI
 */
export async function extractReceiptData(
  imagePath: string,
  imageUrl?: string
): Promise<ExtractedReceiptData> {
  try {
    // Read image file
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBase64 = imageBuffer.toString('base64');
    const imageDataUrl = `data:image/jpeg;base64,${imageBase64}`;

    // Use OCR agent to extract text
    const ocrResult = await executeAgentTask({
      agentId: 'ocr',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all text from this receipt image. Return the raw text exactly as it appears.',
            },
            {
              type: 'image_url',
              image_url: { url: imageDataUrl },
            },
          ],
        },
      ],
      responseFormat: 'text',
    });

    // Store OCR text for later use
    const extractedOcrText = ocrResult;

    // Use bookkeeping agent to extract structured data
    const extractionResult = await executeAgentTask({
      agentId: 'bookkeeping',
      messages: [
        {
          role: 'user',
          content: `Extract structured data from this receipt:

${extractedOcrText}

Return a JSON object with:
- merchant: Merchant/store name
- date: Transaction date (ISO format)
- total: Total amount
- subtotal: Subtotal if available
- tax: Tax amount if available
- items: Array of items with description, quantity, price, total
- paymentMethod: Payment method if visible
- receiptNumber: Receipt/invoice number if available
- address: Merchant address if available
- phone: Merchant phone if available
- email: Merchant email if available

Be accurate and extract only information that is clearly visible.`,
        },
      ],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(extractionResult);
    
    return {
      merchant: parsed.merchant || 'Unknown',
      date: parsed.date || new Date().toISOString(),
      total: parseFloat(parsed.total) || 0,
      subtotal: parsed.subtotal ? parseFloat(parsed.subtotal) : undefined,
      tax: parsed.tax ? parseFloat(parsed.tax) : undefined,
      items: parsed.items || [],
      paymentMethod: parsed.paymentMethod,
      receiptNumber: parsed.receiptNumber,
      address: parsed.address,
      phone: parsed.phone,
      email: parsed.email,
    };
  } catch (error: any) {
    console.error('Error extracting receipt data:', error);
    throw new Error(`Failed to extract receipt data: ${error.message}`);
  }
}

/**
 * Categorize a receipt using AI
 */
export async function categorizeReceipt(
  receiptData: ExtractedReceiptData
): Promise<ReceiptCategorization> {
  try {
    // Use bookkeeping agent for categorization
    const result = await categorizeTransaction({
      description: `${receiptData.merchant} - Receipt ${receiptData.receiptNumber || ''}`,
      amount: receiptData.total,
      type: 'expense',
      date: new Date(receiptData.date),
    });

    // Also get tax categorization
    const taxResult = await categorizeTaxExpense({
      description: `${receiptData.merchant} - Receipt`,
      amount: receiptData.total,
      category: result.category,
    });

    return {
      category: result.category,
      accountCode: result.accountCode,
      taxDeductible: taxResult.taxDeductible,
      notes: `${result.notes || ''} ${taxResult.notes || ''}`.trim(),
    };
  } catch (error: any) {
    console.error('Error categorizing receipt:', error);
    return {
      category: 'Uncategorized',
      accountCode: 'OTHER',
      taxDeductible: true,
      notes: `Error: ${error.message}`,
    };
  }
}

/**
 * Find potential assignments for a receipt
 */
export async function findReceiptAssignments(receiptId: string): Promise<{
  invoices: Array<{ id: string; invoiceNumber: string; total: number; matchScore: number }>;
  supplierInvoices: Array<{ id: string; invoiceNumber: string; amount: number; matchScore: number }>;
  jobs: Array<{ id: string; jobNumber: string; matchScore: number }>;
}> {
  const receipt = await prisma.receipt.findUnique({
    where: { id: receiptId },
  });

  if (!receipt) {
    throw new Error('Receipt not found');
  }

  const extractedData = receipt.extractedDataJson as ExtractedReceiptData | null;
  if (!extractedData) {
    return { invoices: [], supplierInvoices: [], jobs: [] };
  }

  const total = extractedData.total || 0;
  const merchant = extractedData.merchant || '';
  const date = extractedData.date ? new Date(extractedData.date) : new Date();

  // Find matching invoices (within 30 days, similar amount)
  const startDate = new Date(date);
  startDate.setDate(startDate.getDate() - 30);
  const endDate = new Date(date);
  endDate.setDate(endDate.getDate() + 30);

  const invoices = await prisma.invoice.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
      total: {
        gte: total - 0.01,
        lte: total + 0.01,
      },
    },
    select: {
      id: true,
      invoiceNumber: true,
      total: true,
      job: {
        select: {
          customer: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    take: 10,
  });

  // Find matching supplier invoices
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
      amount: {
        gte: total - 0.01,
        lte: total + 0.01,
      },
    },
    include: {
      supplier: {
        select: {
          name: true,
        },
      },
    },
    take: 10,
  });

  // Find matching jobs (by merchant name or date)
  const jobs = await prisma.job.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
    },
    select: {
      id: true,
      jobNumber: true,
      customer: {
        select: {
          name: true,
        },
      },
    },
    take: 10,
  });

  // Calculate match scores
  const invoiceMatches = invoices.map((inv: any) => {
    let score = 80; // Base score for amount match
    const invoiceTotal = parseFloat(inv.total.toString());
    const difference = Math.abs(invoiceTotal - total);
    if (difference < 0.01) score = 100;
    else if (difference < 1) score = 90;
    else if (difference < 10) score = 85;
    
    // Boost score if merchant name matches customer
    if (merchant && inv.job?.customer?.name && 
        merchant.toLowerCase().includes(inv.job.customer.name.toLowerCase())) {
      score = Math.min(100, score + 10);
    }
    
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      total: invoiceTotal,
      matchScore: score,
    };
  });

  const supplierInvoiceMatches = supplierInvoices.map((si: any) => {
    let score = 80;
    const siAmount = parseFloat(si.amount.toString());
    const difference = Math.abs(siAmount - total);
    if (difference < 0.01) score = 100;
    else if (difference < 1) score = 90;
    else if (difference < 10) score = 85;
    
    // Boost score if merchant matches supplier
    if (merchant && si.supplier?.name && 
        merchant.toLowerCase().includes(si.supplier.name.toLowerCase())) {
      score = Math.min(100, score + 10);
    }
    
    return {
      id: si.id,
      invoiceNumber: si.invoiceNumber,
      amount: siAmount,
      matchScore: score,
    };
  });

  const jobMatches = jobs.map((job: any) => {
    let score = 50; // Base score for date match
    
    // Boost if merchant matches customer
    if (merchant && job.customer?.name && 
        merchant.toLowerCase().includes(job.customer.name.toLowerCase())) {
      score = 70;
    }
    
    return {
      id: job.id,
      jobNumber: job.jobNumber || 'N/A',
      matchScore: score,
    };
  });

  return {
    invoices: invoiceMatches.sort((a: any, b: any) => b.matchScore - a.matchScore),
    supplierInvoices: supplierInvoiceMatches.sort((a: any, b: any) => b.matchScore - a.matchScore),
    jobs: jobMatches.sort((a: any, b: any) => b.matchScore - a.matchScore),
  };
}

/**
 * Assign receipt to an invoice, supplier invoice, or job
 */
export async function assignReceipt(
  receiptId: string,
  assignment: {
    type: 'invoice' | 'supplier-invoice' | 'job';
    id: string;
  }
): Promise<any> {
  const receipt = await prisma.receipt.findUnique({
    where: { id: receiptId },
  });

  if (!receipt) {
    throw new Error('Receipt not found');
  }

  const updateData: any = {
    status: 'assigned',
    assignedAt: new Date(),
  };

  if (assignment.type === 'invoice') {
    updateData.assignedToInvoiceId = assignment.id;
  } else if (assignment.type === 'supplier-invoice') {
    updateData.assignedToSupplierInvoiceId = assignment.id;
  } else if (assignment.type === 'job') {
    updateData.assignedToJobId = assignment.id;
  }

  return await prisma.receipt.update({
    where: { id: receiptId },
    data: updateData,
    include: {
      assignedToInvoice: true,
      assignedToSupplierInvoice: true,
      assignedToJob: true,
    },
  });
}

