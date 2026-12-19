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
  const invoices = await prisma.invoice.findMany({
    where: {
      createdAt: { gte: startDate, lte: endDate },
    },
  });

  let matched = 0;
  let unmatched = 0;
  const discrepancies: any[] = [];

  for (const invoice of invoices) {
    const invoiceTotal = parseFloat((invoice.total ?? 0).toString());
    if (invoice.status === 'paid') {
      matched++;
    } else if (invoice.status !== 'void') {
      unmatched++;
      discrepancies.push({
        type: 'unpaid_invoice',
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        expected: invoiceTotal,
        actual: 0,
        difference: invoiceTotal,
      });
    }
  }

  return {
    matched,
    unmatched,
    discrepancies,
  };
}

/**
 * Generate financial report using AI (with deterministic DB fallback when AI is unconfigured)
 */
export async function generateFinancialReport(
  startDate: Date,
  endDate: Date,
  reportType: 'profit-loss' | 'balance-sheet' | 'cash-flow' | 'expense-summary'
): Promise<any> {
  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'partial', 'sent'] },
      },
      include: {
        job: {
          include: { customer: true },
        },
      },
    });

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { in: ['paid', 'scheduled', 'unpaid'] },
      },
      include: { supplier: true },
    });

    const income = invoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0);
    const expenses = supplierInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.amount ?? 0).toString()), 0);
    const netProfit = income - expenses;

    const baselineReport = {
      reportType,
      period: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
      },
      totalIncome: income,
      totalExpenses: expenses,
      netProfit,
      profitMargin: income > 0 ? Number(((netProfit / income) * 100).toFixed(2)) : 0,
      invoiceCount: invoices.length,
      supplierInvoiceCount: supplierInvoices.length,
      aiEnhanced: false,
      insights: [
        `Recorded $${income.toFixed(2)} across ${invoices.length} invoice(s) and $${expenses.toFixed(2)} across ${supplierInvoices.length} supplier invoice(s).`,
      ],
    };

    try {
      const prompt = `Generate a ${reportType} report for an electrical contracting business:

Period: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}
Total Income: $${income.toFixed(2)}
Total Expenses: $${expenses.toFixed(2)}
Net Profit: $${netProfit.toFixed(2)}

Number of Invoices: ${invoices.length}
Number of Supplier Invoices: ${supplierInvoices.length}

Return a comprehensive ${reportType} report in JSON format with detailed breakdowns, categories, and insights.`;

      const result = await executeAgentTask({
        agentId: 'bookkeeping',
        messages: [{ role: 'user', content: prompt }],
        responseFormat: 'json_object',
      });

      return { ...baselineReport, ...JSON.parse(result), aiEnhanced: true };
    } catch (_aiError) {
      return baselineReport;
    }
  } catch (error: any) {
    console.error('Error generating financial report:', error);
    throw error;
  }
}

/**
 * Analyze financial trends (with deterministic DB fallback when AI is unconfigured)
 */
export async function analyzeFinancialTrends(months: number = 12): Promise<any> {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        status: { not: 'void' },
      },
    });

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    const totalIncome = invoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0);
    const totalExpenses = supplierInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.amount ?? 0).toString()), 0);
    const netProfit = totalIncome - totalExpenses;

    // Build deterministic monthly series
    const monthlyMap = new Map<string, { month: string; income: number; expenses: number; net: number }>();
    for (const inv of invoices) {
      const m = inv.createdAt.toISOString().slice(0, 7);
      const entry = monthlyMap.get(m) || { month: m, income: 0, expenses: 0, net: 0 };
      entry.income += parseFloat((inv.total ?? 0).toString());
      entry.net = entry.income - entry.expenses;
      monthlyMap.set(m, entry);
    }
    for (const sInv of supplierInvoices) {
      const m = sInv.createdAt.toISOString().slice(0, 7);
      const entry = monthlyMap.get(m) || { month: m, income: 0, expenses: 0, net: 0 };
      entry.expenses += parseFloat((sInv.amount ?? 0).toString());
      entry.net = entry.income - entry.expenses;
      monthlyMap.set(m, entry);
    }
    const monthlyTrends = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));

    const baselineTrends = {
      months,
      totalIncome,
      totalExpenses,
      netProfit,
      transactionCount: invoices.length + supplierInvoices.length,
      monthlyTrends,
      revenueTrends: monthlyTrends.map((m) => ({ month: m.month, amount: m.income })),
      expensePatterns: monthlyTrends.map((m) => ({ month: m.month, amount: m.expenses })),
      profitability: {
        netProfit,
        margin: totalIncome > 0 ? Number(((netProfit / totalIncome) * 100).toFixed(2)) : 0,
      },
      insights: [
        `Analyzed ${invoices.length} invoice(s) ($${totalIncome.toFixed(2)}) and ${supplierInvoices.length} supplier bill(s) ($${totalExpenses.toFixed(2)}) over the last ${months} months.`,
      ],
      aiEnhanced: false,
    };

    try {
      const prompt = `Analyze financial trends for an electrical contracting business over the last ${months} months:

Total Income: $${totalIncome.toFixed(2)}
Total Expenses: $${totalExpenses.toFixed(2)}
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

      return { ...baselineTrends, ...JSON.parse(result), aiEnhanced: true };
    } catch (_aiError) {
      return baselineTrends;
    }
  } catch (error: any) {
    console.error('Error analyzing financial trends:', error);
    throw error;
  }
}









