/**
 * Bookkeeping Routes
 * AI-powered bookkeeping and financial management
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  categorizeTransaction,
  reconcileTransactions,
  generateFinancialReport,
  analyzeFinancialTrends,
} from '../services/bookkeepingService';
import { sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';
import prisma from '../lib/prisma';

export const bookkeepingRouter = Router();
const routeLogger = logger.withContext('BookkeepingRoute');

// All routes require authentication
bookkeepingRouter.use(authenticateApiKey);

/**
 * GET /api/bookkeeping/payroll-summary
 * Get payroll summary for bookkeeping
 */
bookkeepingRouter.get('/payroll-summary', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { startDate, endDate } = (req as any).query;

  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }

  const payrollRuns = await prisma.payrollRun.findMany({
    where: {
      payDate: {
        gte: new Date(startDate),
        lte: new Date(endDate),
      },
      status: { in: ['approved', 'processing', 'paid'] },
    },
    include: {
      entries: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              employeeId: true,
            },
          },
          deductions: true,
        },
      },
    },
  });

  const summary = {
    totalRuns: payrollRuns.length,
    totalGross: payrollRuns.reduce((sum, run) => sum + Number(run.totalGross), 0),
    totalTaxes: payrollRuns.reduce((sum, run) => 
      sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.totalTaxes), 0), 0
    ),
    totalDeductions: payrollRuns.reduce((sum, run) => sum + Number(run.totalDeductions), 0),
    totalNet: payrollRuns.reduce((sum, run) => sum + Number(run.totalNet), 0),
    employeeCount: new Set(payrollRuns.flatMap(run => run.entries.map(e => e.userId))).size,
    runs: payrollRuns.map(run => ({
      id: run.id,
      runNumber: run.runNumber,
      payDate: run.payDate,
      totalGross: Number(run.totalGross),
      totalTaxes: run.entries.reduce((sum, e) => sum + Number(e.totalTaxes), 0),
      totalDeductions: Number(run.totalDeductions),
      totalNet: Number(run.totalNet),
      employeeCount: run.employeeCount,
    })),
  };

  res.json(summary);
}));

/**
 * POST /api/bookkeeping/categorize
 * Categorize a transaction using AI
 */
bookkeepingRouter.post('/categorize', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { description, amount, type, date } = (req as any).body;
  
  routeLogger.debug('Categorizing transaction', { description, amount, type });

  if (!description || amount === undefined || !type || !date) {
    throw new ValidationError('description, amount, type, and date are required');
  }

  const amountNum = parseFloat(amount);
  if (isNaN(amountNum)) {
    throw new ValidationError('amount must be a valid number');
  }

  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    throw new ValidationError('Invalid date format');
  }

  // Validate type is 'income' or 'expense'
  if (type !== 'income' && type !== 'expense') {
    throw new ValidationError('type must be either "income" or "expense"');
  }

  // Sanitize inputs
  const sanitizedDescription = sanitizeString(description, 500);

  const result = await categorizeTransaction({
    description: sanitizedDescription,
    amount: amountNum,
    type: type as 'income' | 'expense',
    date: dateObj,
  });

  routeLogger.info('Transaction categorized successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/bookkeeping/reconcile
 * Reconcile transactions for a period
 */
bookkeepingRouter.post('/reconcile', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { startDate, endDate } = (req as any).body;
  
  routeLogger.debug('Reconciling transactions', { startDate, endDate });

  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid startDate or endDate format');
  }

  if (start > end) {
    throw new ValidationError('startDate must be before endDate');
  }

  const result = await reconcileTransactions(start, end);

  routeLogger.info('Transactions reconciled successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/bookkeeping/report
 * Generate a financial report
 */
bookkeepingRouter.post('/report', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { startDate, endDate, reportType } = (req as any).body;
  
  routeLogger.debug('Generating financial report', { startDate, endDate, reportType });

  if (!startDate || !endDate || !reportType) {
    throw new ValidationError('startDate, endDate, and reportType are required');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ValidationError('Invalid startDate or endDate format');
  }

  if (start > end) {
    throw new ValidationError('startDate must be before endDate');
  }

  // Validate report type
  const validReportTypes = ['profit-loss', 'balance-sheet', 'cash-flow', 'expense-summary'];
  if (!validReportTypes.includes(reportType)) {
    throw new ValidationError(`reportType must be one of: ${validReportTypes.join(', ')}`);
  }

  const result = await generateFinancialReport(start, end, reportType as 'profit-loss' | 'balance-sheet' | 'cash-flow' | 'expense-summary');

  routeLogger.info('Financial report generated successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * GET /api/bookkeeping/trends
 * Analyze financial trends
 */
bookkeepingRouter.get('/trends', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const monthsParam = (req as any).query?.months as string;
  
  routeLogger.debug('Analyzing financial trends', { months: monthsParam });

  const months = monthsParam ? parseInt(monthsParam) : 12;
  if (isNaN(months) || months < 1 || months > 60) {
    throw new ValidationError('months must be a number between 1 and 60');
  }

  const result = await analyzeFinancialTrends(months);

  routeLogger.info('Financial trends analyzed successfully');
  res.json({
    success: true,
    data: result,
  });
}));









