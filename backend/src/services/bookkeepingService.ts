/**
 * Bookkeeping Service
 * AI-powered bookkeeping, transaction categorization, and financial reporting
 */

import prisma from '../lib/prisma';
import { executeAgentTask } from './aiAgentService';

export interface Transaction {
  id: string;
  date: Date;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category?: string;
  accountCode?: string;
  invoiceId?: string;
  supplierInvoiceId?: string;
  paymentId?: string;
  notes?: string;
}

export interface BookkeepingReport {
  period: { start: Date; end: Date };
  income: {
    total: number;
    byCategory: Record<string, number>;
    byCustomer: Record<string, number>;
  };
  expenses: {
    total: number;
    byCategory: Record<string, number>;
    bySupplier: Record<string, number>;
  };
  profit: number;
  transactions: Transaction[];
}

/**
 * Categorize a transaction using AI
 */
export async function categorizeTransaction(transaction: {
  description: string;
  amount: number;
  type: 'income' | 'expense';
  date: Date;
}): Promise<{ category: string; accountCode: string; taxDeductible: boolean; notes?: string }> {
  try {
    const result = await executeAgentTask({
      agentId: 'bookkeeping',
      messages: [
        {
          role: 'user',
          content: `Categorize this transaction for an electrical contracting business:

Description: ${transaction.description}
Amount: $${transaction.amount.toFixed(2)}
Type: ${transaction.type}
Date: ${transaction.date.toISOString().split('T')[0]}

Return a JSON object with:
- category: The expense/income category (e.g., "Materials", "Labor", "Equipment Rental", "Office Supplies")
- accountCode: Standard accounting code (e.g., "COGS", "OPEX", "REVENUE")
- taxDeductible: boolean indicating if this is tax-deductible
- notes: Any relevant notes about the categorization

Be specific and accurate.`,
        },
      ],
      responseFormat: 'json_object',
    });

    const parsed = JSON.parse(result);
    return {
      category: parsed.category || 'Uncategorized',
      accountCode: parsed.accountCode || 'OTHER',
      taxDeductible: parsed.taxDeductible !== false,
      notes: parsed.notes,
    };
  } catch (error: any) {
    console.error('Error categorizing transaction:', error);
    return {
      category: 'Uncategorized',
      accountCode: 'OTHER',
      taxDeductible: false,
      notes: `Error: ${error.message}`,
    };
  }
}

/**
 * Reconcile transactions with invoices and payments
 */
export async function reconcileTransactions(
  startDate: Date,
  endDate: Date
): Promise<{ matched: number; unmatched: number; discrepancies: any[] }> {
  // Get all invoices and payments in the period
  const invoices = await prisma.invoice.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
    },
    include: { payments: true },
  });

  const payments = await prisma.payment.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
    },
  });

  // Match transactions
  let matched = 0;
  const unmatched: any[] = [];
  const discrepancies: any[] = [];

  // This would integrate with bank statements or accounting system
  // For now, we'll match invoices to payments
  for (const invoice of invoices) {
    const totalPaid = invoice.payments.reduce((sum: any, p: any) => sum + parseFloat(p.amount.toString()), 0);
    const invoiceTotal = parseFloat(invoice.total.toString());

    if (Math.abs(totalPaid - invoiceTotal) > 0.01) {
      discrepancies.push({
        type: 'invoice_payment_mismatch',
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        expected: invoiceTotal,
        actual: totalPaid,
        difference: invoiceTotal - totalPaid,
      });
    } else {
      matched++;
    }
  }

  return {
    matched,
    unmatched: unmatched.length,
    discrepancies,
  };
}

/**
 * Generate financial report using AI
 */
export async function generateFinancialReport(
  startDate: Date,
  endDate: Date,
  reportType: 'profit-loss' | 'balance-sheet' | 'cash-flow' | 'expense-summary'
): Promise<any> {
  try {
    // Get financial data
    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'partial'] },
      },
      include: { customer: true },
    });

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'partial'] },
      },
      include: { supplier: true },
    });

    const income = invoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total.toString()), 0);
    const expenses = supplierInvoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.totalCost.toString()), 0);

    const prompt = `Generate a ${reportType} report for an electrical contracting business:

Period: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}
Total Income: $${income.toFixed(2)}
Total Expenses: $${expenses.toFixed(2)}
Net Profit: $${(income - expenses).toFixed(2)}

Number of Invoices: ${invoices.length}
Number of Supplier Invoices: ${supplierInvoices.length}

Return a comprehensive ${reportType} report in JSON format with detailed breakdowns, categories, and insights.`;

    const result = await executeAgentTask({
      agentId: 'bookkeeping',
      messages: [{ role: 'user', content: prompt }],
      responseFormat: 'json_object',
    });

    return JSON.parse(result);
  } catch (error: any) {
    console.error('Error generating financial report:', error);
    throw error;
  }
}

/**
 * Analyze financial trends
 */
export async function analyzeFinancialTrends(months: number = 12): Promise<any> {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'partial'] },
      },
    });

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'partial'] },
      },
    });

    const prompt = `Analyze financial trends for an electrical contracting business over the last ${months} months:

Total Income: $${invoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total.toString()), 0).toFixed(2)}
Total Expenses: $${supplierInvoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.totalCost.toString()), 0).toFixed(2)}
Number of Transactions: ${invoices.length + supplierInvoices.length}

Provide insights on:
- Revenue trends
- Expense patterns
- Profitability analysis
- Areas of concern
- Cost-saving opportunities

Return a JSON object with detailed analysis.`;

    const result = await executeAgentTask({
      agentId: 'bookkeeping',
      messages: [{ role: 'user', content: prompt }],
      responseFormat: 'json_object',
    });

    return JSON.parse(result);
  } catch (error: any) {
    console.error('Error analyzing financial trends:', error);
    throw error;
  }
}









