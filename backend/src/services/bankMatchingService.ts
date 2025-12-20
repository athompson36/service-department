/**
 * Bank Matching Service
 * 
 * Handles automated payment matching between bank transactions and invoices
 */

import prisma from '../lib/prisma';
import { matchPaymentToInvoice, scheduleSupplierPaymentsForJob } from './paymentService';

export interface MatchCandidate {
  invoice: any;
  confidence: number;
  reason: string;
}

/**
 * Find potential invoice matches for a bank transaction
 */
export async function findInvoiceMatches(
  transactionId: string
): Promise<MatchCandidate[]> {
  const transaction = await prisma.bankTransaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction || transaction.type !== 'credit') {
    return []; // Only match credit transactions (payments received)
  }

  const amount = parseFloat(transaction.amount.toString());
  const candidates: MatchCandidate[] = [];

  // Find unpaid invoices with matching amounts
  const exactMatches = await prisma.invoice.findMany({
    where: {
      status: 'sent',
      total: {
        gte: amount - 0.01, // Allow for small rounding differences
        lte: amount + 0.01,
      },
    },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
    },
  });

  for (const invoice of exactMatches) {
    const invoiceTotal = parseFloat(invoice.total.toString());
    const difference = Math.abs(invoiceTotal - amount);
    const confidence = difference < 0.01 ? 100 : Math.max(0, 100 - (difference / invoiceTotal * 100));

    candidates.push({
      invoice,
      confidence,
      reason: `Exact amount match: $${amount.toFixed(2)}`,
    });
  }

  // Find invoices with similar amounts (within 5%)
  const similarMatches = await prisma.invoice.findMany({
    where: {
      status: 'sent',
      total: {
        gte: amount * 0.95,
        lte: amount * 1.05,
      },
      id: {
        notIn: exactMatches.map((i: any) => i.id),
      },
    },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
    },
  });

  for (const invoice of similarMatches) {
    const invoiceTotal = parseFloat(invoice.total.toString());
    const difference = Math.abs(invoiceTotal - amount);
    const confidence = Math.max(0, 100 - (difference / invoiceTotal * 100));

    candidates.push({
      invoice,
      confidence,
      reason: `Similar amount match: $${amount.toFixed(2)} vs $${invoiceTotal.toFixed(2)}`,
    });
  }

  // Check for invoice number in transaction description
  if (transaction.description) {
    const invoiceNumberMatch = transaction.description.match(/(?:invoice|inv)[\s#:]*([A-Z0-9-]+)/i);
    if (invoiceNumberMatch) {
      const invoiceNumber = invoiceNumberMatch[1];
      const invoice = await prisma.invoice.findUnique({
        where: { invoiceNumber },
        include: {
          job: {
            include: {
              customer: true,
            },
          },
        },
      });

      if (invoice && invoice.status === 'sent') {
        const invoiceTotal = parseFloat(invoice.total.toString());
        const difference = Math.abs(invoiceTotal - amount);
        const confidence = difference < 0.01 ? 95 : Math.max(50, 95 - (difference / invoiceTotal * 100));

        // Check if already in candidates
        const existingIndex = candidates.findIndex(c => c.invoice.id === invoice.id);
        if (existingIndex >= 0) {
          // Boost confidence if invoice number matches
          candidates[existingIndex].confidence = Math.min(100, candidates[existingIndex].confidence + 10);
          candidates[existingIndex].reason += ` (Invoice number found in description)`;
        } else {
          candidates.push({
            invoice,
            confidence,
            reason: `Invoice number "${invoiceNumber}" found in transaction description`,
          });
        }
      }
    }
  }

  // Sort by confidence (highest first)
  return candidates.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Automatically match a bank transaction to an invoice
 */
export async function autoMatchTransaction(
  transactionId: string,
  invoiceId: string,
  confidence?: number
): Promise<{
  matched: boolean;
  invoice: any;
  scheduledPayments?: any;
}> {
  const transaction = await prisma.bankTransaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  if (transaction.type !== 'credit') {
    throw new Error('Can only match credit transactions to invoices');
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      job: true,
    },
  });

  if (!invoice) {
    throw new Error('Invoice not found');
  }

  if (invoice.status === 'paid') {
    throw new Error('Invoice is already paid');
  }

  const amount = parseFloat(transaction.amount.toString());
  const invoiceTotal = parseFloat(invoice.total.toString());

  // Match payment to invoice
  const matchResult = await matchPaymentToInvoice(invoiceId, amount);

  // Update transaction with match
  await prisma.bankTransaction.update({
    where: { id: transactionId },
    data: {
      matchedInvoiceId: invoiceId,
      matchConfidence: confidence || (Math.abs(amount - invoiceTotal) < 0.01 ? 100 : 90),
    },
  });

  // If invoice is fully paid, schedule supplier payments
  let scheduledPayments = null;
  if (matchResult.remainingBalance <= 0.01) {
    try {
      scheduledPayments = await scheduleSupplierPaymentsForJob(invoice.jobId);
    } catch (error: any) {
      console.error('Error scheduling supplier payments:', error);
    }
  }

  return {
    matched: true,
    invoice: await prisma.invoice.findUnique({
      where: { id: invoiceId },
    }),
    scheduledPayments,
  };
}

/**
 * Unmatch a transaction from an invoice
 */
export async function unmatchTransaction(transactionId: string): Promise<any> {
  const transaction = await prisma.bankTransaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) {
    throw new Error('Transaction not found');
  }

  if (!transaction.matchedInvoiceId) {
    throw new Error('Transaction is not matched to an invoice');
  }

  // Update transaction
  const updated = await prisma.bankTransaction.update({
    where: { id: transactionId },
    data: {
      matchedInvoiceId: null,
      matchConfidence: null,
    },
  });

  // Note: We don't automatically unmark the invoice as paid
  // This should be done manually if needed

  return updated;
}

/**
 * Batch match transactions to invoices
 */
export async function batchMatchTransactions(
  transactionIds: string[],
  minConfidence: number = 80
): Promise<{
  matched: number;
  failed: number;
  results: Array<{ transactionId: string; success: boolean; error?: string }>;
}> {
  const results: Array<{ transactionId: string; success: boolean; error?: string }> = [];
  let matched = 0;
  let failed = 0;

  for (const transactionId of transactionIds) {
    try {
      const candidates = await findInvoiceMatches(transactionId);
      
      if (candidates.length > 0 && candidates[0].confidence >= minConfidence) {
        const bestMatch = candidates[0];
        await autoMatchTransaction(transactionId, bestMatch.invoice.id, bestMatch.confidence);
        matched++;
        results.push({ transactionId, success: true });
      } else {
        failed++;
        results.push({
          transactionId,
          success: false,
          error: candidates.length === 0 
            ? 'No matching invoices found' 
            : `Confidence too low: ${candidates[0].confidence}%`,
        });
      }
    } catch (error: any) {
      failed++;
      results.push({ transactionId, success: false, error: error.message });
    }
  }

  return { matched, failed, results };
}










