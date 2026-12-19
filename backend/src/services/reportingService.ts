/**
 * Reporting Service
 * Generates financial, operational, and analytical reports
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const reportLogger = logger.withContext('ReportingService');

export interface ReportFilters {
  startDate?: Date;
  endDate?: Date;
  customerId?: string;
  jobId?: string;
  employeeId?: string;
  status?: string;
  category?: string;
}

export interface RevenueReport {
  totalRevenue: number;
  totalInvoices: number;
  paidInvoices: number;
  unpaidInvoices: number;
  averageInvoiceAmount: number;
  revenueByCustomer: Array<{ customerId: string; customerName: string; revenue: number; invoiceCount: number }>;
  revenueByMonth: Array<{ month: string; revenue: number; invoiceCount: number }>;
  revenueByStatus: Array<{ status: string; revenue: number; count: number }>;
}

export interface ExpenseReport {
  totalExpenses: number;
  totalSupplierInvoices: number;
  paidExpenses: number;
  unpaidExpenses: number;
  averageExpenseAmount: number;
  expensesBySupplier: Array<{ supplierId: string; supplierName: string; expenses: number; invoiceCount: number }>;
  expensesByMonth: Array<{ month: string; expenses: number; invoiceCount: number }>;
  expensesByCategory: Array<{ category: string; expenses: number; count: number }>;
}

export interface ProfitLossReport {
  period: { start: Date; end: Date };
  revenue: {
    total: number;
    breakdown: Array<{ source: string; amount: number }>;
  };
  expenses: {
    total: number;
    breakdown: Array<{ category: string; amount: number }>;
  };
  profit: {
    gross: number;
    net: number;
    margin: number; // percentage
  };
  summary: {
    totalInvoices: number;
    totalExpenses: number;
    averageProfitPerJob: number;
  };
}

export interface JobCompletionReport {
  totalJobs: number;
  completedJobs: number;
  inProgressJobs: number;
  pendingJobs: number;
  cancelledJobs: number;
  averageCompletionTime: number; // in days
  jobsByStatus: Array<{ status: string; count: number; percentage: number }>;
  jobsByEmployee: Array<{ employeeId: string; employeeName: string; jobCount: number; completedCount: number }>;
  jobsByMonth: Array<{ month: string; total: number; completed: number }>;
}

export interface EmployeePerformanceReport {
  employeeId: string;
  employeeName: string;
  period: { start: Date; end: Date };
  jobsCompleted: number;
  jobsInProgress: number;
  totalHoursWorked: number;
  averageJobCompletionTime: number;
  customerSatisfaction?: number;
  revenueGenerated: number;
  efficiency: number; // jobs per hour
}

export interface MaterialUsageReport {
  period: { start: Date; end: Date };
  totalMaterialsUsed: number;
  totalCost: number;
  materialsByJob: Array<{ jobId: string; jobNumber: string; materialCount: number; cost: number }>;
  materialsByCategory: Array<{ category: string; quantity: number; cost: number }>;
  topMaterials: Array<{ partName: string; quantity: number; cost: number }>;
}

export interface CashFlowReport {
  period: { start: Date; end: Date };
  openingBalance: number;
  closingBalance: number;
  netCashFlow: number;
  cashInflows: {
    total: number;
    bySource: Array<{ source: string; amount: number; count: number }>;
    byMonth: Array<{ month: string; amount: number; count: number }>;
  };
  cashOutflows: {
    total: number;
    byCategory: Array<{ category: string; amount: number; count: number }>;
    byMonth: Array<{ month: string; amount: number; count: number }>;
  };
  monthlyCashFlow: Array<{ month: string; inflow: number; outflow: number; net: number }>;
}

export interface TaxReport {
  period: { start: Date; end: Date };
  totalRevenue: number;
  totalExpenses: number;
  taxableIncome: number;
  estimatedTax: number;
  revenueByTaxCategory: Array<{ category: string; revenue: number; taxable: boolean }>;
  expensesByTaxCategory: Array<{ category: string; expenses: number; deductible: boolean }>;
  taxDeductions: Array<{ type: string; amount: number; description: string }>;
}

export interface CustomerReport {
  period: { start: Date; end: Date };
  totalCustomers: number;
  activeCustomers: number;
  newCustomers: number;
  customersByStatus: Array<{ status: string; count: number }>;
  topCustomers: Array<{
    customerId: string;
    customerName: string;
    totalRevenue: number;
    jobCount: number;
    averageJobValue: number;
    lastJobDate: Date | null;
  }>;
  customerAcquisition: Array<{ month: string; newCustomers: number }>;
  customerRetention: {
    retentionRate: number;
    churnedCustomers: number;
    repeatCustomers: number;
  };
}

export interface ScheduleReport {
  period: { start: Date; end: Date };
  totalJobs: number;
  scheduledJobs: number;
  completedJobs: number;
  cancelledJobs: number;
  jobsByStatus: Array<{ status: string; count: number }>;
  jobsByDay: Array<{ date: string; scheduled: number; completed: number; cancelled: number }>;
  jobsByEmployee: Array<{
    employeeId: string;
    employeeName: string;
    scheduledCount: number;
    completedCount: number;
    averageDuration: number;
  }>;
  utilizationRate: number;
  averageJobDuration: number;
  peakDays: Array<{ day: string; jobCount: number }>;
}

/**
 * Generate revenue report
 */
export async function generateRevenueReport(filters: ReportFilters = {}): Promise<RevenueReport> {
  const { startDate, endDate, customerId } = filters;

  const where: any = {};
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }
  if (customerId) {
    where.job = { customerId };
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      job: {
        include: { customer: true },
      },
    },
  });

  const totalRevenue = invoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0);
  const paidInvoices = invoices.filter((inv: any) => inv.status === 'paid');
  const unpaidInvoices = invoices.filter((inv: any) => inv.status !== 'paid');

  // Revenue by customer
  const revenueByCustomerMap = new Map<string, { customerName: string; revenue: number; invoiceCount: number }>();
  invoices.forEach((inv: any) => {
    const key = inv.job?.customerId || 'unassigned';
    const customerName = inv.job?.customer?.name || 'Unknown Customer';
    const existing = revenueByCustomerMap.get(key) || { customerName, revenue: 0, invoiceCount: 0 };
    existing.revenue += parseFloat((inv.total ?? 0).toString());
    existing.invoiceCount++;
    revenueByCustomerMap.set(key, existing);
  });

  const revenueByCustomer = Array.from(revenueByCustomerMap.entries()).map(([customerId, data]: [string, any]) => ({
    customerId,
    ...data,
  }));

  // Revenue by month
  const revenueByMonthMap = new Map<string, { revenue: number; invoiceCount: number }>();
  invoices.forEach((inv: any) => {
    const month = inv.createdAt.toISOString().substring(0, 7); // YYYY-MM
    const existing = revenueByMonthMap.get(month) || { revenue: 0, invoiceCount: 0 };
    existing.revenue += parseFloat(inv.total.toString());
    existing.invoiceCount++;
    revenueByMonthMap.set(month, existing);
  });

  const revenueByMonth = Array.from(revenueByMonthMap.entries())
    .map(([month, data]: [string, any]) => ({ month, ...data }))
    .sort((a: any, b: any) => a.month.localeCompare(b.month));

  // Revenue by status
  const revenueByStatusMap = new Map<string, { revenue: number; count: number }>();
  invoices.forEach((inv: any) => {
    const status = inv.status;
    const existing = revenueByStatusMap.get(status) || { revenue: 0, count: 0 };
    existing.revenue += parseFloat(inv.total.toString());
    existing.count++;
    revenueByStatusMap.set(status, existing);
  });

  const revenueByStatus = Array.from(revenueByStatusMap.entries()).map(([status, data]: [string, any]) => ({
    status,
    ...data,
  }));

  return {
    totalRevenue,
    totalInvoices: invoices.length,
    paidInvoices: paidInvoices.length,
    unpaidInvoices: unpaidInvoices.length,
    averageInvoiceAmount: invoices.length > 0 ? totalRevenue / invoices.length : 0,
    revenueByCustomer,
    revenueByMonth,
    revenueByStatus,
  };
}

/**
 * Generate expense report
 */
export async function generateExpenseReport(filters: ReportFilters = {}): Promise<ExpenseReport> {
  const { startDate, endDate } = filters;

  const where: any = {};
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }

  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where,
    include: { supplier: true },
  });

  const totalExpenses = supplierInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.amount ?? 0).toString()), 0);
  const paidExpenses = supplierInvoices.filter((inv: any) => inv.status === 'paid');
  const unpaidExpenses = supplierInvoices.filter((inv: any) => inv.status !== 'paid');

  // Expenses by supplier
  const expensesBySupplierMap = new Map<string, { supplierName: string; expenses: number; invoiceCount: number }>();
  supplierInvoices.forEach((inv: any) => {
    const key = inv.supplierId;
    const existing = expensesBySupplierMap.get(key) || { supplierName: inv.supplier?.name || 'Unknown Supplier', expenses: 0, invoiceCount: 0 };
    existing.expenses += parseFloat((inv.amount ?? 0).toString());
    existing.invoiceCount++;
    expensesBySupplierMap.set(key, existing);
  });

  const expensesBySupplier = Array.from(expensesBySupplierMap.entries()).map(([supplierId, data]: [string, any]) => ({
    supplierId,
    ...data,
  }));

  // Expenses by month
  const expensesByMonthMap = new Map<string, { expenses: number; invoiceCount: number }>();
  supplierInvoices.forEach((inv: any) => {
    const month = inv.createdAt.toISOString().substring(0, 7);
    const existing = expensesByMonthMap.get(month) || { expenses: 0, invoiceCount: 0 };
    existing.expenses += parseFloat((inv.amount ?? 0).toString());
    existing.invoiceCount++;
    expensesByMonthMap.set(month, existing);
  });

  const expensesByMonth = Array.from(expensesByMonthMap.entries())
    .map(([month, data]: [string, any]) => ({ month, ...data }))
    .sort((a: any, b: any) => a.month.localeCompare(b.month));

  // Expenses by category
  const expensesByCategoryMap = new Map<string, { expenses: number; count: number }>();
  supplierInvoices.forEach((inv: any) => {
    const cat = inv.supplier?.name || 'Materials & Supplies';
    const existing = expensesByCategoryMap.get(cat) || { expenses: 0, count: 0 };
    existing.expenses += parseFloat((inv.amount ?? 0).toString());
    existing.count++;
    expensesByCategoryMap.set(cat, existing);
  });

  const expensesByCategory = Array.from(expensesByCategoryMap.entries()).map(([category, data]: [string, any]) => ({
    category,
    ...data,
  }));

  return {
    totalExpenses,
    totalSupplierInvoices: supplierInvoices.length,
    paidExpenses: paidExpenses.length,
    unpaidExpenses: unpaidExpenses.length,
    averageExpenseAmount: supplierInvoices.length > 0 ? totalExpenses / supplierInvoices.length : 0,
    expensesBySupplier,
    expensesByMonth,
    expensesByCategory,
  };
}

/**
 * Generate profit/loss report
 */
export async function generateProfitLossReport(filters: ReportFilters = {}): Promise<ProfitLossReport> {
  const { startDate, endDate } = filters;

  const revenueReport = await generateRevenueReport(filters);
  const expenseReport = await generateExpenseReport(filters);

  const grossProfit = revenueReport.totalRevenue - expenseReport.totalExpenses;
  const netProfit = grossProfit; // Could subtract taxes, etc.
  const margin = revenueReport.totalRevenue > 0 ? (netProfit / revenueReport.totalRevenue) * 100 : 0;

  // Get jobs for average profit calculation
  const jobWhere: any = {};
  if (startDate || endDate) {
    jobWhere.createdAt = {};
    if (startDate) jobWhere.createdAt.gte = startDate;
    if (endDate) jobWhere.createdAt.lte = endDate;
  }

  const jobs = await prisma.job.findMany({
    where: jobWhere,
    include: { invoices: true },
  });

  const jobsWithRevenue = jobs.filter((job: any) => job.invoices.length > 0);
  const averageProfitPerJob = jobsWithRevenue.length > 0 ? netProfit / jobsWithRevenue.length : 0;

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    revenue: {
      total: revenueReport.totalRevenue,
      breakdown: revenueReport.revenueByCustomer.map((c: any) => ({
        source: c.customerName,
        amount: c.revenue,
      })),
    },
    expenses: {
      total: expenseReport.totalExpenses,
      breakdown: expenseReport.expensesByCategory.map((c: any) => ({
        category: c.category,
        amount: c.expenses,
      })),
    },
    profit: {
      gross: grossProfit,
      net: netProfit,
      margin,
    },
    summary: {
      totalInvoices: revenueReport.totalInvoices,
      totalExpenses: expenseReport.totalSupplierInvoices,
      averageProfitPerJob,
    },
  };
}

/**
 * Generate job completion report
 */
export async function generateJobCompletionReport(filters: ReportFilters = {}): Promise<JobCompletionReport> {
  const { startDate, endDate, employeeId } = filters;

  const where: any = {};
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }
  if (employeeId) {
    where.assignments = { some: { userId: employeeId } };
  }

  const jobs = await prisma.job.findMany({
    where,
    include: {
      assignments: {
        include: { user: true },
      },
    },
  });

  const isComplete = (status: string) => ['complete', 'completed', 'invoiced', 'paid'].includes(status);
  const isInProgress = (status: string) => ['working', 'in_progress', 'scheduled'].includes(status);
  const isPending = (status: string) => ['lead', 'estimating', 'pending'].includes(status);

  const completedJobs = jobs.filter((j: any) => isComplete(j.status));
  const inProgressJobs = jobs.filter((j: any) => isInProgress(j.status));
  const pendingJobs = jobs.filter((j: any) => isPending(j.status));
  const cancelledJobs = jobs.filter((j: any) => j.status === 'cancelled');

  // Calculate average completion time (createdAt -> updatedAt for completed jobs)
  const completionTimes = completedJobs.map((j: any) => {
    const start = j.createdAt.getTime();
    const end = (j.updatedAt || j.createdAt).getTime();
    return Math.max(0, (end - start) / (1000 * 60 * 60 * 24));
  });
  const averageCompletionTime = completionTimes.length > 0
    ? completionTimes.reduce((a: number, b: number) => a + b, 0) / completionTimes.length
    : 0;

  // Jobs by status
  const statusCounts = new Map<string, number>();
  jobs.forEach((j: any) => {
    statusCounts.set(j.status, (statusCounts.get(j.status) || 0) + 1);
  });

  const jobsByStatus = Array.from(statusCounts.entries()).map(([status, count]: [string, number]) => ({
    status,
    count,
    percentage: jobs.length > 0 ? (count / jobs.length) * 100 : 0,
  }));

  // Jobs by employee
  const jobsByEmployeeMap = new Map<string, { employeeName: string; jobCount: number; completedCount: number }>();
  jobs.forEach((j: any) => {
    for (const assignment of j.assignments || []) {
      const key = assignment.userId;
      const existing = jobsByEmployeeMap.get(key) || {
        employeeName: assignment.user?.name || 'Unknown',
        jobCount: 0,
        completedCount: 0,
      };
      existing.jobCount++;
      if (isComplete(j.status)) existing.completedCount++;
      jobsByEmployeeMap.set(key, existing);
    }
  });

  const jobsByEmployee = Array.from(jobsByEmployeeMap.entries()).map(([empId, data]: [string, any]) => ({
    employeeId: empId,
    ...data,
  }));

  // Jobs by month
  const jobsByMonthMap = new Map<string, { total: number; completed: number }>();
  jobs.forEach((j: any) => {
    const month = j.createdAt.toISOString().substring(0, 7);
    const existing = jobsByMonthMap.get(month) || { total: 0, completed: 0 };
    existing.total++;
    if (isComplete(j.status)) existing.completed++;
    jobsByMonthMap.set(month, existing);
  });

  const jobsByMonth = Array.from(jobsByMonthMap.entries())
    .map(([month, data]: [string, any]) => ({ month, ...data }))
    .sort((a: any, b: any) => a.month.localeCompare(b.month));

  return {
    totalJobs: jobs.length,
    completedJobs: completedJobs.length,
    inProgressJobs: inProgressJobs.length,
    pendingJobs: pendingJobs.length,
    cancelledJobs: cancelledJobs.length,
    averageCompletionTime,
    jobsByStatus,
    jobsByEmployee,
    jobsByMonth,
  };
}

/**
 * Generate employee performance report
 */
export async function generateEmployeePerformanceReport(
  employeeId: string,
  filters: ReportFilters = {}
): Promise<EmployeePerformanceReport> {
  const { startDate, endDate } = filters;

  const employee = await prisma.user.findUnique({
    where: { id: employeeId },
  });

  if (!employee) {
    throw new Error('Employee not found');
  }

  const where: any = { assignments: { some: { userId: employeeId } } };
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }

  const jobs = await prisma.job.findMany({
    where,
    include: { invoices: true },
  });

  const completedJobs = jobs.filter((j: any) => ['complete', 'completed', 'invoiced', 'paid'].includes(j.status));
  const inProgressJobs = jobs.filter((j: any) => ['working', 'in_progress'].includes(j.status));

  // Calculate total hours from time cards
  const timeCards = await prisma.timeCard.findMany({
    where: {
      userId: employeeId,
      ...(startDate || endDate ? {
        clockInAt: {
          ...(startDate ? { gte: startDate } : {}),
          ...(endDate ? { lte: endDate } : {}),
        },
      } : {}),
    },
  });

  const totalHoursWorked = timeCards.reduce((sum: number, tc: any) => sum + ((tc.totalMinutes || 0) / 60), 0);

  // Calculate average completion time
  const completionTimes = completedJobs.map((j: any) => {
    const start = j.createdAt.getTime();
    const end = (j.updatedAt || j.createdAt).getTime();
    return Math.max(0, (end - start) / (1000 * 60 * 60 * 24));
  });
  const averageJobCompletionTime = completionTimes.length > 0
    ? completionTimes.reduce((a: number, b: number) => a + b, 0) / completionTimes.length
    : 0;

  // Calculate revenue generated
  const revenueGenerated = jobs.reduce((sum: any, job: any) => {
    const jobRevenue = job.invoices.reduce((invSum: any, inv: any) => {
      return invSum + parseFloat(inv.total.toString());
    }, 0);
    return sum + jobRevenue;
  }, 0);

  const efficiency = totalHoursWorked > 0 ? completedJobs.length / totalHoursWorked : 0;

  return {
    employeeId,
    employeeName: employee.name,
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    jobsCompleted: completedJobs.length,
    jobsInProgress: inProgressJobs.length,
    totalHoursWorked,
    averageJobCompletionTime,
    revenueGenerated,
    efficiency,
  };
}

/**
 * Generate material usage report
 */
export async function generateMaterialUsageReport(filters: ReportFilters = {}): Promise<MaterialUsageReport> {
  const { startDate, endDate, jobId } = filters;

  const where: any = {};
  if (jobId) {
    where.jobId = jobId;
  } else if (startDate || endDate) {
    where.job = {
      createdAt: {},
    };
    if (startDate) where.job.createdAt.gte = startDate;
    if (endDate) where.job.createdAt.lte = endDate;
  }

  const jobMaterials = await prisma.jobMaterial.findMany({
    where,
    include: {
      job: true,
      part: true,
    },
  });

  const totalCost = jobMaterials.reduce((sum: any, jm: any) => {
    const unitCost = parseFloat(jm.unitCost?.toString() || '0');
    const quantity = jm.quantity || 0;
    return sum + (unitCost * quantity);
  }, 0);

  // Materials by job
  const materialsByJobMap = new Map<string, { jobNumber: string; materialCount: number; cost: number }>();
  jobMaterials.forEach((jm: any) => {
    const key = jm.jobId;
    const existing = materialsByJobMap.get(key) || {
      jobNumber: jm.job.jobNumber || 'Unknown',
      materialCount: 0,
      cost: 0,
    };
    existing.materialCount++;
    const unitCost = parseFloat(jm.unitCost?.toString() || '0');
    const quantity = jm.quantity || 0;
    existing.cost += unitCost * quantity;
    materialsByJobMap.set(key, existing);
  });

  const materialsByJob = Array.from(materialsByJobMap.entries()).map(([jobId, data]) => ({
    jobId,
    ...data,
  }));

  // Materials by category
  const materialsByCategoryMap = new Map<string, { quantity: number; cost: number }>();
  jobMaterials.forEach((jm: any) => {
    const category = jm.part?.category || 'Uncategorized';
    const existing = materialsByCategoryMap.get(category) || { quantity: 0, cost: 0 };
    existing.quantity += jm.quantity || 0;
    const unitCost = parseFloat(jm.unitCost?.toString() || '0');
    existing.cost += unitCost * (jm.quantity || 0);
    materialsByCategoryMap.set(category, existing);
  });

  const materialsByCategory = Array.from(materialsByCategoryMap.entries()).map(([category, data]) => ({
    category,
    ...data,
  }));

  // Top materials
  const materialsMap = new Map<string, { partName: string; quantity: number; cost: number }>();
  jobMaterials.forEach((jm: any) => {
    const partName = jm.part?.name || 'Unknown';
    const existing = materialsMap.get(partName) || { partName, quantity: 0, cost: 0 };
    existing.quantity += jm.quantity || 0;
    const unitCost = parseFloat(jm.unitCost?.toString() || '0');
    existing.cost += unitCost * (jm.quantity || 0);
    materialsMap.set(partName, existing);
  });

  const topMaterials = Array.from(materialsMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10);

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    totalMaterialsUsed: jobMaterials.length,
    totalCost,
    materialsByJob,
    materialsByCategory,
    topMaterials,
  };
}

/**
 * Generate cash flow report
 */
export async function generateCashFlowReport(filters: ReportFilters = {}): Promise<CashFlowReport> {
  const { startDate, endDate } = filters;

  reportLogger.info('Generating cash flow report', { startDate, endDate });

  // Get paid invoices (cash inflows)
  const paidInvoices = await prisma.invoice.findMany({
    where: {
      status: 'paid',
      createdAt: {
        gte: startDate || new Date(0),
        lte: endDate || new Date(),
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

  // Get paid supplier invoices (cash outflows)
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: {
        gte: startDate || new Date(0),
        lte: endDate || new Date(),
      },
      status: 'paid',
    },
    include: {
      supplier: true,
    },
  });

  // Calculate opening balance (paid invoices - paid supplier invoices before startDate)
  const openingInvoices = await prisma.invoice.findMany({
    where: {
      status: 'paid',
      createdAt: {
        lt: startDate || new Date(0),
      },
    },
  });
  const openingExpenses = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: {
        lt: startDate || new Date(0),
      },
      status: 'paid',
    },
  });
  const openingBalance =
    openingInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0) -
    openingExpenses.reduce((sum: number, e: any) => sum + parseFloat((e.amount ?? 0).toString()), 0);

  // Cash inflows
  const totalInflows = paidInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0);
  const inflowsBySourceMap = new Map<string, { amount: number; count: number }>();
  paidInvoices.forEach((inv: any) => {
    const source = inv.job?.customer?.name || 'Customer Invoices';
    const existing = inflowsBySourceMap.get(source) || { amount: 0, count: 0 };
    existing.amount += parseFloat((inv.total ?? 0).toString());
    existing.count++;
    inflowsBySourceMap.set(source, existing);
  });
  const inflowsBySource = Array.from(inflowsBySourceMap.entries()).map(([source, data]) => ({
    source,
    ...data,
  }));

  // Inflows by month
  const inflowsByMonthMap = new Map<string, { amount: number; count: number }>();
  paidInvoices.forEach((inv: any) => {
    const month = (inv.paidAt || inv.createdAt).toISOString().substring(0, 7);
    const existing = inflowsByMonthMap.get(month) || { amount: 0, count: 0 };
    existing.amount += parseFloat((inv.total ?? 0).toString());
    existing.count++;
    inflowsByMonthMap.set(month, existing);
  });
  const inflowsByMonth = Array.from(inflowsByMonthMap.entries())
    .map(([month, data]: [string, any]) => ({ month, ...data }))
    .sort((a: any, b: any) => a.month.localeCompare(b.month));

  // Cash outflows
  const totalOutflows = supplierInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.amount ?? 0).toString()), 0);
  const outflowsByCategoryMap = new Map<string, { amount: number; count: number }>();
  supplierInvoices.forEach((inv: any) => {
    const category = inv.supplier?.name || 'Supplier Bills';
    const existing = outflowsByCategoryMap.get(category) || { amount: 0, count: 0 };
    existing.amount += parseFloat((inv.amount ?? 0).toString());
    existing.count++;
    outflowsByCategoryMap.set(category, existing);
  });
  const outflowsByCategory = Array.from(outflowsByCategoryMap.entries()).map(([category, data]: [string, any]) => ({
    category,
    ...data,
  }));

  // Outflows by month
  const outflowsByMonthMap = new Map<string, { amount: number; count: number }>();
  supplierInvoices.forEach((inv: any) => {
    const month = inv.createdAt.toISOString().substring(0, 7);
    const existing = outflowsByMonthMap.get(month) || { amount: 0, count: 0 };
    existing.amount += parseFloat((inv.amount ?? 0).toString());
    existing.count++;
    outflowsByMonthMap.set(month, existing);
  });
  const outflowsByMonth = Array.from(outflowsByMonthMap.entries())
    .map(([month, data]: [string, any]) => ({ month, ...data }))
    .sort((a: any, b: any) => a.month.localeCompare(b.month));

  // Monthly cash flow
  const allMonths = new Set([...inflowsByMonth.map((i: any) => i.month), ...outflowsByMonth.map((o: any) => o.month)]);
  const monthlyCashFlow = Array.from(allMonths)
    .sort()
    .map(month => {
      const inflow = inflowsByMonth.find(i => i.month === month)?.amount || 0;
      const outflow = outflowsByMonth.find(o => o.month === month)?.amount || 0;
      return {
        month,
        inflow,
        outflow,
        net: inflow - outflow,
      };
    });

  const netCashFlow = totalInflows - totalOutflows;
  const closingBalance = openingBalance + netCashFlow;

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    openingBalance,
    closingBalance,
    netCashFlow,
    cashInflows: {
      total: totalInflows,
      bySource: inflowsBySource,
      byMonth: inflowsByMonth,
    },
    cashOutflows: {
      total: totalOutflows,
      byCategory: outflowsByCategory,
      byMonth: outflowsByMonth,
    },
    monthlyCashFlow,
  };
}

/**
 * Generate tax report
 */
export async function generateTaxReport(filters: ReportFilters = {}): Promise<TaxReport> {
  const { startDate, endDate } = filters;

  reportLogger.info('Generating tax report', { startDate, endDate });

  // Get revenue (from invoices)
  const invoices = await prisma.invoice.findMany({
    where: {
      createdAt: {
        gte: startDate || new Date(0),
        lte: endDate || new Date(),
      },
      status: {
        in: ['paid', 'sent'],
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

  // Get expenses (from supplier invoices)
  const supplierInvoices = await prisma.supplierInvoice.findMany({
    where: {
      createdAt: {
        gte: startDate || new Date(0),
        lte: endDate || new Date(),
      },
      status: 'paid',
    },
  });

  const totalRevenue = invoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.total ?? 0).toString()), 0);
  const totalExpenses = supplierInvoices.reduce((sum: number, inv: any) => sum + parseFloat((inv.amount ?? 0).toString()), 0);
  const taxableIncome = totalRevenue - totalExpenses;

  // Simple tax estimation (adjust based on your tax rate)
  const estimatedTaxRate = 0.25; // 25% - adjust as needed
  const estimatedTax = taxableIncome * estimatedTaxRate;

  // Revenue by tax category
  const revenueByTaxCategoryMap = new Map<string, { revenue: number; taxable: boolean }>();
  invoices.forEach((inv: any) => {
    // Categorize revenue (all revenue is typically taxable)
    const category = 'Service Revenue';
    const existing = revenueByTaxCategoryMap.get(category) || { revenue: 0, taxable: true };
    existing.revenue += parseFloat((inv.total ?? 0).toString());
    revenueByTaxCategoryMap.set(category, existing);
  });
  const revenueByTaxCategory = Array.from(revenueByTaxCategoryMap.entries()).map(([category, data]) => ({
    category,
    ...data,
  }));

  // Expenses by tax category
  const expensesByTaxCategoryMap = new Map<string, { expenses: number; deductible: boolean }>();
  supplierInvoices.forEach((inv: any) => {
    const category = 'Materials & Supplies';
    const existing = expensesByTaxCategoryMap.get(category) || { expenses: 0, deductible: true };
    existing.expenses += parseFloat((inv.amount ?? 0).toString());
    expensesByTaxCategoryMap.set(category, existing);
  });
  const expensesByTaxCategory = Array.from(expensesByTaxCategoryMap.entries()).map(([category, data]) => ({
    category,
    ...data,
  }));

  // Tax deductions
  const taxDeductions = [
    {
      type: 'Business Expenses',
      amount: totalExpenses,
      description: 'Total business expenses (supplier invoices, materials, etc.)',
    },
    {
      type: 'Depreciation',
      amount: 0, // Calculate based on assets if available
      description: 'Equipment and asset depreciation',
    },
  ];

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    totalRevenue,
    totalExpenses,
    taxableIncome,
    estimatedTax,
    revenueByTaxCategory,
    expensesByTaxCategory,
    taxDeductions,
  };
}

/**
 * Generate customer report
 */
export async function generateCustomerReport(filters: ReportFilters = {}): Promise<CustomerReport> {
  const { startDate, endDate } = filters;

  reportLogger.info('Generating customer report', { startDate, endDate });

  // Get all customers
  const allCustomers = await prisma.customer.findMany({
    include: {
      jobs: {
        where: {
          createdAt: {
            gte: startDate || new Date(0),
            lte: endDate || new Date(),
          },
        },
        include: {
          invoices: true,
        },
      },
    },
  });

  const totalCustomers = allCustomers.length;
  const activeCustomers = allCustomers.filter((c: any) => c.jobs.length > 0).length;
  const newCustomers = allCustomers.filter((c: any) => 
    c.createdAt >= (startDate || new Date(0)) && c.createdAt <= (endDate || new Date())
  ).length;

  // Customers by status (using job status as proxy)
  const customersByStatusMap = new Map<string, number>();
  allCustomers.forEach((customer: any) => {
    if (customer.jobs.length === 0) {
      const existing = customersByStatusMap.get('No Jobs') || 0;
      customersByStatusMap.set('No Jobs', existing + 1);
    } else {
      const latestJob = customer.jobs.sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      const status = latestJob.status || 'Unknown';
      const existing = customersByStatusMap.get(status) || 0;
      customersByStatusMap.set(status, existing + 1);
    }
  });
  const customersByStatus = Array.from(customersByStatusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  // Top customers by revenue
  const customerRevenueMap = new Map<string, {
    customerId: string;
    customerName: string;
    totalRevenue: number;
    jobCount: number;
    averageJobValue: number;
    lastJobDate: Date | null;
  }>();

  allCustomers.forEach((customer: any) => {
    const totalRevenue = customer.jobs.reduce((sum: number, job: any) => {
      return sum + job.invoices.reduce((invSum: number, inv: any) => {
        return invSum + parseFloat((inv.total ?? 0).toString());
      }, 0);
    }, 0);

    const lastJobDate = customer.jobs.length > 0
      ? customer.jobs.sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())[0].createdAt
      : null;

    customerRevenueMap.set(customer.id, {
      customerId: customer.id,
      customerName: customer.name,
      totalRevenue,
      jobCount: customer.jobs.length,
      averageJobValue: customer.jobs.length > 0 ? totalRevenue / customer.jobs.length : 0,
      lastJobDate,
    });
  });

  const topCustomers = Array.from(customerRevenueMap.values())
    .sort((a: any, b: any) => b.totalRevenue - a.totalRevenue)
    .slice(0, 10);

  // Customer acquisition by month
  const acquisitionMap = new Map<string, number>();
  allCustomers.forEach((customer: any) => {
    const month = customer.createdAt.toISOString().substring(0, 7);
    const existing = acquisitionMap.get(month) || 0;
    acquisitionMap.set(month, existing + 1);
  });
  const customerAcquisition = Array.from(acquisitionMap.entries())
    .map(([month, newCustomers]) => ({ month, newCustomers }))
    .sort((a, b) => a.month.localeCompare(b.month));

  // Customer retention
  const repeatCustomers = allCustomers.filter((c: any) => c.jobs.length > 1).length;
  const churnedCustomers = allCustomers.filter((c: any) => {
    if (c.jobs.length === 0) return false;
    const lastJobDate = c.jobs.sort((a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime())[0].createdAt;
    const daysSinceLastJob = (new Date().getTime() - lastJobDate.getTime()) / (1000 * 60 * 60 * 24);
    return daysSinceLastJob > 90; // Churned if no job in 90 days
  }).length;
  const retentionRate = totalCustomers > 0 ? ((totalCustomers - churnedCustomers) / totalCustomers) * 100 : 0;

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    totalCustomers,
    activeCustomers,
    newCustomers,
    customersByStatus,
    topCustomers,
    customerAcquisition,
    customerRetention: {
      retentionRate,
      churnedCustomers,
      repeatCustomers,
    },
  };
}

/**
 * Generate schedule report
 */
export async function generateScheduleReport(filters: ReportFilters = {}): Promise<ScheduleReport> {
  const { startDate, endDate, employeeId } = filters;

  reportLogger.info('Generating schedule report', { startDate, endDate, employeeId });

  // Get jobs in the period
  const jobs = await prisma.job.findMany({
    where: {
      scheduledFor: {
        gte: startDate || new Date(0),
        lte: endDate || new Date(),
      },
      ...(employeeId ? {
        assignments: {
          some: {
            userId: employeeId,
          },
        },
      } : {}),
    },
    include: {
      assignments: {
        include: {
          user: true,
        },
      },
    },
  });

  const totalJobs = jobs.length;
  const scheduledJobs = jobs.filter((j: any) => j.status === 'scheduled').length;
  const completedJobs = jobs.filter((j: any) => j.status === 'complete').length;
  const cancelledJobs = jobs.filter((j: any) => j.status === 'cancelled').length;

  // Jobs by status
  const jobsByStatusMap = new Map<string, number>();
  jobs.forEach((job: any) => {
    const status = job.status || 'Unknown';
    const existing = jobsByStatusMap.get(status) || 0;
    jobsByStatusMap.set(status, existing + 1);
  });
  const jobsByStatus = Array.from(jobsByStatusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  // Jobs by day
  const jobsByDayMap = new Map<string, { scheduled: number; completed: number; cancelled: number }>();
  jobs.forEach((job: any) => {
    if (!job.scheduledFor) return;
    const date = job.scheduledFor.toISOString().substring(0, 10);
    const existing = jobsByDayMap.get(date) || { scheduled: 0, completed: 0, cancelled: 0 };
    if (job.status === 'scheduled') existing.scheduled++;
    if (job.status === 'complete') existing.completed++;
    if (job.status === 'cancelled') existing.cancelled++;
    jobsByDayMap.set(date, existing);
  });
  const jobsByDay = Array.from(jobsByDayMap.entries())
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Jobs by employee
  const jobsByEmployeeMap = new Map<string, {
    employeeId: string;
    employeeName: string;
    scheduledCount: number;
    completedCount: number;
    totalDuration: number;
    jobCount: number;
  }>();

  jobs.forEach((job: any) => {
    job.assignments.forEach((assignment: any) => {
      if (!assignment.user) return;
      const key = assignment.userId;
      const existing = jobsByEmployeeMap.get(key) || {
        employeeId: assignment.userId,
        employeeName: assignment.user.name,
        scheduledCount: 0,
        completedCount: 0,
        totalDuration: 0,
        jobCount: 0,
      };
      existing.jobCount++;
      if (job.status === 'scheduled') existing.scheduledCount++;
      if (job.status === 'complete') existing.completedCount++;
      if (job.scheduledDuration) existing.totalDuration += job.scheduledDuration;
      jobsByEmployeeMap.set(key, existing);
    });
  });

  const jobsByEmployee = Array.from(jobsByEmployeeMap.values()).map((emp: any) => ({
    ...emp,
    averageDuration: emp.jobCount > 0 ? emp.totalDuration / emp.jobCount : 0,
  }));

  // Utilization rate (scheduled jobs / total available time slots)
  const totalDays = Math.ceil(((endDate || new Date()).getTime() - (startDate || new Date(0)).getTime()) / (1000 * 60 * 60 * 24));
  const availableSlots = totalDays * 8; // Assume 8 hours per day
  const utilizationRate = availableSlots > 0 ? (scheduledJobs / availableSlots) * 100 : 0;

  // Average job duration
  const totalDuration = jobs.reduce((sum: any, job: any) => sum + (job.scheduledDuration || 0), 0);
  const averageJobDuration = jobs.length > 0 ? totalDuration / jobs.length : 0;

  // Peak days
  const peakDays = Array.from(jobsByDayMap.entries())
    .map(([day, data]) => ({
      day,
      jobCount: data.scheduled + data.completed,
    }))
    .sort((a, b) => b.jobCount - a.jobCount)
    .slice(0, 10);

  return {
    period: {
      start: startDate || new Date(0),
      end: endDate || new Date(),
    },
    totalJobs,
    scheduledJobs,
    completedJobs,
    cancelledJobs,
    jobsByStatus,
    jobsByDay,
    jobsByEmployee,
    utilizationRate,
    averageJobDuration,
    peakDays,
  };
}

