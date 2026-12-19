/**
 * Tax Management Service
 * AI-powered tax calculations, categorization, and filing management
 */

import prisma from '../lib/prisma';
import { executeAgentTask } from './aiAgentService';

export interface TaxCalculation {
  salesTax: number;
  salesTaxRate: number;
  taxableAmount: number;
  taxExempt: boolean;
  taxCategory: string;
}

export interface TaxSummary {
  period: { start: Date; end: Date };
  totalSalesTax: number;
  totalIncomeTax: number;
  totalPayrollTax: number;
  deductibleExpenses: number;
  estimatedTaxLiability: number;
  byCategory: Record<string, number>;
}

/**
 * Calculate sales tax for an invoice
 */
export async function calculateSalesTax(
  amount: number,
  state: string,
  city?: string
): Promise<TaxCalculation> {
  try {
    // Try to use AI agent for tax calculation, but fall back to basic calculation if not available
    try {
      const result = await executeAgentTask({
        agentId: 'tax-management',
        messages: [
          {
            role: 'user',
            content: `Calculate sales tax for an electrical contracting business:

Amount: $${amount.toFixed(2)}
State: ${state}
City: ${city || 'Not specified'}

Return a JSON object with:
- salesTaxRate: The applicable sales tax rate as a percentage
- salesTax: The calculated sales tax amount
- taxableAmount: The amount subject to tax
- taxExempt: boolean indicating if this transaction is tax-exempt
- taxCategory: The tax category (e.g., "Services", "Materials", "Mixed")

Use current tax rates for ${state}.`,
          },
        ],
        responseFormat: 'json_object',
      });

      const parsed = JSON.parse(result);
      const rate = parseFloat(parsed.salesTaxRate) || 0;
      const taxAmount = (amount * rate) / 100;

      return {
        salesTax: taxAmount,
        salesTaxRate: rate,
        taxableAmount: amount,
        taxExempt: parsed.taxExempt === true,
        taxCategory: parsed.taxCategory || 'Services',
      };
    } catch (aiError: any) {
      // If AI agent is not available, use basic state tax rates
      if (aiError.message?.includes('LLM provider not available') || aiError.message?.includes('not available')) {
        // Basic state sales tax rates (approximate)
        const stateTaxRates: Record<string, number> = {
          'CA': 7.25, 'TX': 6.25, 'FL': 6.0, 'NY': 8.0, 'IL': 6.25,
          'PA': 6.0, 'OH': 5.75, 'GA': 4.0, 'NC': 4.75, 'MI': 6.0,
        };
        
        const rate = stateTaxRates[state.toUpperCase()] || 6.0; // Default to 6% if state not found
        const taxAmount = (amount * rate) / 100;

        return {
          salesTax: taxAmount,
          salesTaxRate: rate,
          taxableAmount: amount,
          taxExempt: false,
          taxCategory: 'Services',
        };
      }
      // Re-throw other errors
      throw aiError;
    }
  } catch (error: any) {
    console.error('Error calculating sales tax:', error);
    // Default to 0% if calculation fails
    return {
      salesTax: 0,
      salesTaxRate: 0,
      taxableAmount: amount,
      taxExempt: false,
      taxCategory: 'Services',
    };
  }
}

/**
 * Categorize expense for tax purposes
 */
export async function categorizeTaxExpense(expense: {
  description: string;
  amount: number;
  category: string;
}): Promise<{ taxDeductible: boolean; taxCategory: string; notes?: string }> {
  try {
    try {
      const result = await executeAgentTask({
        agentId: 'tax-management',
        messages: [
          {
            role: 'user',
            content: `Categorize this expense for tax purposes:

Description: ${expense.description}
Amount: $${expense.amount.toFixed(2)}
Category: ${expense.category}

Return a JSON object with:
- taxDeductible: boolean indicating if this is tax-deductible
- taxCategory: Tax category (e.g., "Business Expense", "COGS", "Depreciation", "Non-deductible")
- notes: Any relevant tax notes

Be accurate and consider current tax laws.`,
        },
      ],
      responseFormat: 'json_object',
    });

      const parsed = JSON.parse(result);
      return {
        taxDeductible: parsed.taxDeductible !== false,
        taxCategory: parsed.taxCategory || 'Business Expense',
        notes: parsed.notes,
      };
    } catch (aiError: any) {
      // If AI agent is not available, use basic categorization
      if (aiError.message?.includes('LLM provider not available') || aiError.message?.includes('not available')) {
        // Most business expenses are deductible
        const commonDeductibleCategories = ['Materials', 'Supplies', 'Equipment', 'Tools', 'Vehicle', 'Office', 'Utilities', 'Rent', 'Insurance'];
        const isDeductible = commonDeductibleCategories.some(cat => 
          expense.category.toLowerCase().includes(cat.toLowerCase()) ||
          expense.description.toLowerCase().includes(cat.toLowerCase())
        );

        return {
          taxDeductible: isDeductible,
          taxCategory: isDeductible ? 'Business Expense' : 'Other',
          notes: 'Categorized without AI assistance. Please verify with tax professional.',
        };
      }
      // Re-throw other errors
      throw aiError;
    }
  } catch (error: any) {
    console.error('Error categorizing tax expense:', error);
    // Default to deductible business expense
    return {
      taxDeductible: true,
      taxCategory: 'Business Expense',
      notes: 'Unable to categorize. Please verify with tax professional.',
    };
  }
}

/**
 * Generate tax summary for a period
 */
export async function generateTaxSummary(
  startDate: Date,
  endDate: Date
): Promise<TaxSummary> {
  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    const supplierInvoices = await prisma.supplierInvoice.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    // Get payroll runs for the period
    const payrollRuns = await prisma.payrollRun.findMany({
      where: {
        payDate: { gte: startDate, lte: endDate },
        status: { in: ['approved', 'processing', 'paid'] },
      },
      include: {
        entries: true,
      },
    });

    const totalRevenue = invoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total?.toString() || '0'), 0);
    const totalExpenses = supplierInvoices.reduce((sum: any, inv: any) => sum + parseFloat((inv.amount ?? inv.totalCost ?? 0).toString()), 0);
    const totalSalesTax = invoices.reduce((sum: any, inv: any) => {
      const tax = parseFloat(inv.tax?.toString() || '0');
      return sum + tax;
    }, 0);

    // Calculate payroll taxes
    const totalPayrollTax = payrollRuns.reduce((sum, run) => {
      return sum + run.entries.reduce((entrySum, entry) => {
        return entrySum + parseFloat(entry.totalTaxes?.toString() || '0');
      }, 0);
    }, 0);

    // Calculate net income
    const netIncome = totalRevenue - totalExpenses;

    // Try to use AI agent for enhanced calculations, but fall back to basic calculations if not available
    try {
      const prompt = `Generate a tax summary for an electrical contracting business:

Period: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}
Total Revenue: $${totalRevenue.toFixed(2)}
Total Expenses: $${totalExpenses.toFixed(2)}
Total Sales Tax Collected: $${totalSalesTax.toFixed(2)}
Net Income: $${netIncome.toFixed(2)}

Calculate:
- Estimated income tax liability
- Deductible expenses
- Tax by category
- Quarterly tax estimates

Return a comprehensive tax summary in JSON format.`;

      const result = await executeAgentTask({
        agentId: 'tax-management',
        messages: [{ role: 'user', content: prompt }],
        responseFormat: 'json_object',
      });

      const parsed = JSON.parse(result);

      return {
        period: { start: startDate, end: endDate },
        totalSalesTax,
        totalIncomeTax: parsed.totalIncomeTax || 0,
        totalPayrollTax: parsed.totalPayrollTax || totalPayrollTax,
        deductibleExpenses: parsed.deductibleExpenses || totalExpenses,
        estimatedTaxLiability: parsed.estimatedTaxLiability || 0,
        byCategory: parsed.byCategory || {},
      };
    } catch (aiError: any) {
      // If AI agent is not available, use basic calculations
      if (aiError.message?.includes('LLM provider not available') || aiError.message?.includes('not available')) {
        // Basic tax calculations without AI
        // Estimate income tax at ~20% of net income (typical for small business)
        const estimatedIncomeTax = Math.max(0, netIncome * 0.20);
        
        // All expenses are typically deductible for a service business
        const deductibleExpenses = totalExpenses;
        
        // Basic tax categories
        const byCategory: Record<string, number> = {
          'Sales Tax': totalSalesTax,
          'Payroll Tax': totalPayrollTax,
          'Estimated Income Tax': estimatedIncomeTax,
        };

        return {
          period: { start: startDate, end: endDate },
          totalSalesTax,
          totalIncomeTax: estimatedIncomeTax,
          totalPayrollTax,
          deductibleExpenses,
          estimatedTaxLiability: estimatedIncomeTax + totalPayrollTax,
          byCategory,
        };
      }
      // Re-throw other errors
      throw aiError;
    }
  } catch (error: any) {
    console.error('Error generating tax summary:', error);
    throw error;
  }
}

/**
 * Prepare tax documents (1099, etc.)
 */
export async function prepareTaxDocument(
  documentType: '1099' | 'quarterly-estimate' | 'tax-summary',
  year?: number
): Promise<any> {
  try {
    const taxYear = year || new Date().getFullYear();
    const startDate = new Date(taxYear, 0, 1);
    const endDate = new Date(taxYear, 11, 31);

    const summary = await generateTaxSummary(startDate, endDate);

    // Try to use AI agent for document preparation, but fall back to basic format if not available
    try {
      const prompt = `Prepare a ${documentType} for an electrical contracting business for tax year ${taxYear}:

${JSON.stringify(summary, null, 2)}

Return a properly formatted ${documentType} document in JSON format with all required fields and information.`;

      const result = await executeAgentTask({
        agentId: 'tax-management',
        messages: [{ role: 'user', content: prompt }],
        responseFormat: 'json_object',
      });

      return JSON.parse(result);
    } catch (aiError: any) {
      // If AI agent is not available, return basic document structure
      if (aiError.message?.includes('LLM provider not available') || aiError.message?.includes('not available')) {
        // Return basic document structure without AI enhancement
        return {
          documentType,
          taxYear,
          period: summary.period,
          summary: {
            totalRevenue: summary.totalSalesTax + (summary.totalIncomeTax || 0),
            totalExpenses: summary.deductibleExpenses,
            totalTaxes: summary.totalSalesTax + (summary.totalIncomeTax || 0) + summary.totalPayrollTax,
            netIncome: (summary.totalSalesTax + (summary.totalIncomeTax || 0)) - summary.deductibleExpenses,
          },
          taxes: {
            salesTax: summary.totalSalesTax,
            incomeTax: summary.totalIncomeTax || 0,
            payrollTax: summary.totalPayrollTax,
          },
          note: 'Document prepared without AI assistance. Please verify with tax professional.',
        };
      }
      // Re-throw other errors
      throw aiError;
    }
  } catch (error: any) {
    console.error(`Error preparing ${documentType}:`, error);
    throw error;
  }
}









