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
    // Get tax rate from AI or database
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
  } catch (error: any) {
    console.error('Error categorizing tax expense:', error);
    return {
      taxDeductible: true,
      taxCategory: 'Business Expense',
      notes: `Error: ${error.message}`,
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

    const totalRevenue = invoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.total.toString()), 0);
    const totalExpenses = supplierInvoices.reduce((sum: any, inv: any) => sum + parseFloat(inv.totalCost.toString()), 0);
    const totalSalesTax = invoices.reduce((sum: any, inv: any) => {
      const tax = parseFloat(inv.tax?.toString() || '0');
      return sum + tax;
    }, 0);

    const prompt = `Generate a tax summary for an electrical contracting business:

Period: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}
Total Revenue: $${totalRevenue.toFixed(2)}
Total Expenses: $${totalExpenses.toFixed(2)}
Total Sales Tax Collected: $${totalSalesTax.toFixed(2)}
Net Income: $${(totalRevenue - totalExpenses).toFixed(2)}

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
      totalPayrollTax: parsed.totalPayrollTax || 0,
      deductibleExpenses: parsed.deductibleExpenses || totalExpenses,
      estimatedTaxLiability: parsed.estimatedTaxLiability || 0,
      byCategory: parsed.byCategory || {},
    };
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

    const prompt = `Prepare a ${documentType} for an electrical contracting business for tax year ${taxYear}:

${JSON.stringify(summary, null, 2)}

Return a properly formatted ${documentType} document in JSON format with all required fields and information.`;

    const result = await executeAgentTask({
      agentId: 'tax-management',
      messages: [{ role: 'user', content: prompt }],
      responseFormat: 'json_object',
    });

    return JSON.parse(result);
  } catch (error: any) {
    console.error(`Error preparing ${documentType}:`, error);
    throw error;
  }
}









