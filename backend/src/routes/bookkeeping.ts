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

export const bookkeepingRouter = Router();
const routeLogger = logger.withContext('BookkeepingRoute');

// All routes require authentication
bookkeepingRouter.use(authenticateApiKey);

/**
 * POST /api/bookkeeping/categorize
 * Categorize a transaction using AI
 */
bookkeepingRouter.post('/categorize', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { description, amount, type, date } = req.body;
  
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

  // Sanitize inputs
  const sanitizedDescription = sanitizeString(description, 500);
  const sanitizedType = sanitizeString(type, 50);

  const result = await categorizeTransaction({
    description: sanitizedDescription,
    amount: amountNum,
    type: sanitizedType,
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
  const { startDate, endDate } = req.body;
  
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
  const { startDate, endDate, reportType } = req.body;
  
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

  // Sanitize report type
  const sanitizedReportType = sanitizeString(reportType, 50);

  const result = await generateFinancialReport(start, end, sanitizedReportType);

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
  const monthsParam = req.query.months as string;
  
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









