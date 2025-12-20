/**
 * Enhanced Financial Reporting Service
 * Comprehensive financial reporting and analysis
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { generateTaxReport } from './reportingService';
import { calculateCashFlow } from './paymentService';

const reportingLogger = logger.withContext('FinancialReportingService');

export interface FinancialReport {
  period: {
    start: Date;
    end: Date;
  };
  revenue: {
    total: number;
    bySource: Record<string, number>;
    byMonth: Array<{ month: string; amount: number }>;
    growth: number; // Percentage
  };
  expenses: {
    total: number;
    byCategory: Record<string, number>;
    byMonth: Array<{ month: string; amount: number }>;
    growth: number; // Percentage
  };
  profit: {
    total: number;
    margin: number; // Percentage
    byMonth: Array<{ month: string; amount: number; margin: number }>;
  };
  cashFlow: {
    net: number;
    inflows: number;
    outflows: number;
    accountsReceivable: number;
    accountsPayable: number;
  };
  jobs: {
    total: number;
    completed: number;
    inProgress: number;
    averageRevenuePerJob: number;
    averageCostPerJob: number;
    averageProfitPerJob: number;
  };
  customers: {
    total: number;
    active: number;
    new: number;
    averageRevenuePerCustomer: number;
  };
}

/**
 * Generate comprehensive financial report
 */
export async function generateFinancialReport(
  startDate: Date,
  endDate: Date
): Promise<FinancialReport> {
  reportingLogger.debug('Generating financial report', { startDate, endDate });

  // Get previous period for comparison
  const periodDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const previousStartDate = new Date(startDate.getTime() - periodDays * 24 * 60 * 60 * 1000);
  const previousEndDate = new Date(startDate.getTime() - 1);

  // Get invoices (revenue)
  const invoices = await prisma.invoice.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
      status: { in: ['sent', 'paid'] },
    },
    include: {
      job: {
        include: {
          customer: true,
        },
      },
    },
  });

  const previousInvoices = await prisma.invoice.findMany({
    where: {
      createdAt: {
        gte: previousStartDate,
        lte: previousEndDate,
      },
      status: { in: ['sent', 'paid'] },
    },
  });

  // Get supplier invoices (expenses)
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
      status: 'paid',
    },
  });

  const previousSupplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: {
        gte: previousStartDate,
        lte: previousEndDate,
      },
      status: 'paid',
    },
  });

  // Calculate revenue
  const totalRevenue = invoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0);
  const previousRevenue = previousInvoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0);
  const revenueGrowth = previousRevenue > 0
    ? ((totalRevenue - previousRevenue) / previousRevenue) * 100
    : 0;

  // Revenue by source (job type, customer type, etc.)
  const revenueBySource: Record<string, number> = {};
  for (const invoice of invoices) {
    const source = invoice.job?.customer?.name || 'Unknown';
    revenueBySource[source] = (revenueBySource[source] || 0) + Number(invoice.total);
  }

  // Revenue by month
  const revenueByMonth = new Map<string, number>();
  for (const invoice of invoices) {
    const month = invoice.createdAt.toISOString().slice(0, 7); // YYYY-MM
    revenueByMonth.set(month, (revenueByMonth.get(month) || 0) + Number(invoice.total));
  }

  // Calculate expenses
  const totalExpenses = supplierInvoices.reduce((sum: any, inv: any) => sum + Number(inv.amount), 0);
  const previousExpenses = previousSupplierInvoices.reduce((sum: any, inv: any) => sum + Number(inv.amount), 0);
  const expensesGrowth = previousExpenses > 0
    ? ((totalExpenses - previousExpenses) / previousExpenses) * 100
    : 0;

  // Expenses by category (supplier, material type, etc.)
  const expensesByCategory: Record<string, number> = {};
  for (const invoice of supplierInvoices) {
    const category = 'Suppliers'; // Could be enhanced with actual categories
    expensesByCategory[category] = (expensesByCategory[category] || 0) + Number(invoice.amount);
  }

  // Expenses by month
  const expensesByMonth = new Map<string, number>();
  for (const invoice of supplierInvoices) {
    const month = invoice.createdAt.toISOString().slice(0, 7);
    expensesByMonth.set(month, (expensesByMonth.get(month) || 0) + Number(invoice.amount));
  }

  // Calculate profit
  const totalProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  // Profit by month
  const profitByMonth: Array<{ month: string; amount: number; margin: number }> = [];
  const allMonths = new Set([...revenueByMonth.keys(), ...expensesByMonth.keys()]);
  for (const month of Array.from(allMonths).sort()) {
    const revenue = revenueByMonth.get(month) || 0;
    const expenses = expensesByMonth.get(month) || 0;
    const profit = revenue - expenses;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
    profitByMonth.push({ month, amount: profit, margin });
  }

  // Get cash flow data
  const cashFlowData = await calculateCashFlow({ startDate, endDate });

  // Get jobs data
  const jobs = await prisma.job.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      invoices: {
        where: {
          status: { in: ['sent', 'paid'] },
        },
      },
    },
  });

  const completedJobs = jobs.filter((j: any) => j.status === 'complete' || j.status === 'invoiced' || j.status === 'paid');
  const inProgressJobs = jobs.filter((j: any) => j.status === 'scheduled' || j.status === 'working');

  // Calculate job metrics
  const jobRevenues = jobs.map((j: any) => 
    j.invoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0)
  );
  const averageRevenuePerJob = jobRevenues.length > 0
    ? jobRevenues.reduce((sum: any, r: any) => sum + r, 0) / jobRevenues.length
    : 0;

  // Get customer data
  const customers = await prisma.customer.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      jobs: {
        include: {
          invoices: {
            where: {
              status: { in: ['sent', 'paid'] },
            },
          },
        },
      },
    },
  });

  const activeCustomers = customers.filter((c: any) => c.jobs.length > 0);
  const customerRevenues = customers.map((c: any) =>
    c.jobs.reduce((sum: any, job: any) =>
      sum + job.invoices.reduce((s: any, inv: any) => s + Number(inv.total), 0), 0
    )
  );
  const averageRevenuePerCustomer = customerRevenues.length > 0
    ? customerRevenues.reduce((sum: any, r: any) => sum + r, 0) / customerRevenues.length
    : 0;

  const report: FinancialReport = {
    period: {
      start: startDate,
      end: endDate,
    },
    revenue: {
      total: totalRevenue,
      bySource: revenueBySource,
      byMonth: Array.from(revenueByMonth.entries())
        .map(([month, amount]) => ({ month, amount }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      growth: revenueGrowth,
    },
    expenses: {
      total: totalExpenses,
      byCategory: expensesByCategory,
      byMonth: Array.from(expensesByMonth.entries())
        .map(([month, amount]) => ({ month, amount }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      growth: expensesGrowth,
    },
    profit: {
      total: totalProfit,
      margin: profitMargin,
      byMonth: profitByMonth,
    },
    cashFlow: {
      net: cashFlowData.netCashFlow,
      inflows: (cashFlowData as any).totalInflows || 0,
      outflows: (cashFlowData as any).totalOutflows || 0,
      accountsReceivable: cashFlowData.accountsReceivable,
      accountsPayable: cashFlowData.accountsPayable,
    },
    jobs: {
      total: jobs.length,
      completed: completedJobs.length,
      inProgress: inProgressJobs.length,
      averageRevenuePerJob,
      averageCostPerJob: 0, // Would need cost tracking
      averageProfitPerJob: 0, // Would need cost tracking
    },
    customers: {
      total: customers.length,
      active: activeCustomers.length,
      new: customers.length,
      averageRevenuePerCustomer,
    },
  };

  reportingLogger.info('Financial report generated', {
    totalRevenue,
    totalExpenses,
    totalProfit,
    profitMargin: `${profitMargin.toFixed(2)}%`,
  });

  return report;
}

/**
 * Generate profit & loss statement
 */
export async function generateProfitLossStatement(
  startDate: Date,
  endDate: Date
): Promise<{
  period: { start: Date; end: Date };
  revenue: {
    total: number;
    breakdown: Array<{ category: string; amount: number }>;
  };
  expenses: {
    total: number;
    breakdown: Array<{ category: string; amount: number }>;
  };
  netIncome: number;
  margin: number;
}> {
  const report = await generateFinancialReport(startDate, endDate);

  return {
    period: report.period,
    revenue: {
      total: report.revenue.total,
      breakdown: Object.entries(report.revenue.bySource).map(([category, amount]) => ({
        category,
        amount,
      })),
    },
    expenses: {
      total: report.expenses.total,
      breakdown: Object.entries(report.expenses.byCategory).map(([category, amount]) => ({
        category,
        amount,
      })),
    },
    netIncome: report.profit.total,
    margin: report.profit.margin,
  };
}

/**
 * Generate balance sheet (simplified)
 */
export async function generateBalanceSheet(asOfDate: Date): Promise<{
  asOfDate: Date;
  assets: {
    cash: number;
    accountsReceivable: number;
    total: number;
  };
  liabilities: {
    accountsPayable: number;
    total: number;
  };
  equity: {
    retainedEarnings: number;
    total: number;
  };
  totalAssets: number;
  totalLiabilitiesAndEquity: number;
}> {
  reportingLogger.debug('Generating balance sheet', { asOfDate });

  // Get cash flow to determine cash position
  const cashFlow = await calculateCashFlow({
    endDate: asOfDate,
  });

  // Get unpaid invoices (accounts receivable)
  const unpaidInvoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['sent', 'partial'] },
      dueDate: { lte: asOfDate },
    },
  });

  const accountsReceivable = unpaidInvoices.reduce(
    (sum: any, inv: any) => sum + Number(inv.total),
    0
  );

  // Get unpaid supplier invoices (accounts payable)
  const unpaidSupplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      status: { in: ['unpaid', 'scheduled'] },
      dueDate: { lte: asOfDate },
    },
  });

  const accountsPayable = unpaidSupplierInvoices.reduce(
    (sum: any, inv: any) => sum + Number(inv.amount),
    0
  );

  // Calculate retained earnings (simplified - total profit to date)
  const allInvoices = await prisma.invoice.findMany({
    where: {
      status: { in: ['paid'] },
      paidAt: { lte: asOfDate },
    },
  });

  const allSupplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      status: 'paid',
      updatedAt: { lte: asOfDate },
    },
  });

  const totalRevenue = allInvoices.reduce((sum: any, inv: any) => sum + Number(inv.total), 0);
  const totalExpenses = allSupplierInvoices.reduce((sum: any, inv: any) => sum + Number(inv.amount), 0);
  const retainedEarnings = totalRevenue - totalExpenses;

  const cash = cashFlow.netCashFlow; // Simplified
  const totalAssets = cash + accountsReceivable;
  const totalLiabilities = accountsPayable;
  const totalEquity = retainedEarnings;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  return {
    asOfDate,
    assets: {
      cash,
      accountsReceivable,
      total: totalAssets,
    },
    liabilities: {
      accountsPayable,
      total: totalLiabilities,
    },
    equity: {
      retainedEarnings,
      total: totalEquity,
    },
    totalAssets,
    totalLiabilitiesAndEquity,
  };
}

