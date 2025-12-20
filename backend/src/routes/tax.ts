/**
 * Tax Management Routes
 * AI-powered tax calculations and management
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  calculateSalesTax,
  categorizeTaxExpense,
  generateTaxSummary,
  prepareTaxDocument,
} from '../services/taxService';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { sanitizeString, validateStateCode } from '../utils/validation';
import prisma from '../lib/prisma';

export const taxRouter = Router();
const routeLogger = logger.withContext('TaxRoute');

// All routes require authentication
taxRouter.use(authenticateApiKey);

/**
 * GET /api/tax/payroll-tax-summary
 * Get payroll tax summary for tax reporting
 */
taxRouter.get('/payroll-tax-summary', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { year, quarter } = (req as any).query;

  if (!year) {
    throw new ValidationError('year is required');
  }

  const startDate = quarter 
    ? new Date(Number(year), (Number(quarter) - 1) * 3, 1)
    : new Date(Number(year), 0, 1);
  const endDate = quarter
    ? new Date(Number(year), Number(quarter) * 3, 0)
    : new Date(Number(year), 11, 31);

  const payrollRuns = await prisma.payrollRun.findMany({
    where: {
      payDate: {
        gte: startDate,
        lte: endDate,
      },
      status: { in: ['approved', 'processing', 'paid'] },
    },
    include: {
      entries: true,
    },
  });

  const summary = {
    period: {
      year: Number(year),
      quarter: quarter ? Number(quarter) : null,
      startDate,
      endDate,
    },
    totals: {
      federalTax: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.federalTax), 0), 0
      ),
      stateTax: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.stateTax), 0), 0
      ),
      localTax: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.localTax), 0), 0
      ),
      socialSecurityTax: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.socialSecurityTax), 0), 0
      ),
      medicareTax: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.medicareTax), 0), 0
      ),
      totalTaxes: payrollRuns.reduce((sum, run) =>
        sum + run.entries.reduce((entrySum, entry) => entrySum + Number(entry.totalTaxes), 0), 0
      ),
      totalGross: payrollRuns.reduce((sum, run) => sum + Number(run.totalGross), 0),
    },
    byEmployee: payrollRuns.flatMap(run => run.entries).reduce((acc: any, entry) => {
      const userId = entry.userId;
      if (!acc[userId]) {
        acc[userId] = {
          userId,
          federalTax: 0,
          stateTax: 0,
          localTax: 0,
          socialSecurityTax: 0,
          medicareTax: 0,
          totalTaxes: 0,
          grossPay: 0,
        };
      }
      acc[userId].federalTax += Number(entry.federalTax);
      acc[userId].stateTax += Number(entry.stateTax);
      acc[userId].localTax += Number(entry.localTax);
      acc[userId].socialSecurityTax += Number(entry.socialSecurityTax);
      acc[userId].medicareTax += Number(entry.medicareTax);
      acc[userId].totalTaxes += Number(entry.totalTaxes);
      acc[userId].grossPay += Number(entry.grossPay);
      return acc;
    }, {}),
  };

  res.json(summary);
}));

/**
 * POST /api/tax/calculate-sales-tax
 * Calculate sales tax for an amount
 */
taxRouter.post('/calculate-sales-tax', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { amount, state, city } = (req as any).body;
  
  routeLogger.debug('Calculating sales tax', { amount, state, city });

  if (!amount || !state) {
    throw new ValidationError('amount and state are required');
  }

  const amountNum = parseFloat(amount);
  if (isNaN(amountNum) || amountNum < 0) {
    throw new ValidationError('amount must be a positive number');
  }

  // Validate state format
  const sanitizedState = sanitizeString(state, 2).toUpperCase();
  if (!validateStateCode(sanitizedState)) {
    throw new ValidationError('Invalid state code');
  }

  const sanitizedCity = city ? sanitizeString(city, 100) : undefined;

  const result = await calculateSalesTax(amountNum, sanitizedState, sanitizedCity);

  routeLogger.info('Sales tax calculated successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/tax/categorize-expense
 * Categorize an expense for tax purposes
 */
taxRouter.post('/categorize-expense', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { description, amount, category } = (req as any).body;
  
  routeLogger.debug('Categorizing tax expense', { description, amount, category });

  if (!description || amount === undefined || !category) {
    throw new ValidationError('description, amount, and category are required');
  }

  const amountNum = parseFloat(amount);
  if (isNaN(amountNum)) {
    throw new ValidationError('amount must be a valid number');
  }

  // Sanitize inputs
  const sanitizedDescription = sanitizeString(description, 500);
  const sanitizedCategory = sanitizeString(category, 100);

  const result = await categorizeTaxExpense({
    description: sanitizedDescription,
    amount: amountNum,
    category: sanitizedCategory,
  });

  routeLogger.info('Tax expense categorized successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/tax/summary
 * Generate tax summary for a period
 */
taxRouter.post('/summary', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { startDate, endDate } = (req as any).body;
  
  routeLogger.debug('Generating tax summary', { startDate, endDate });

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

  const result = await generateTaxSummary(start, end);

  routeLogger.info('Tax summary generated successfully');
  res.json({
    success: true,
    data: result,
  });
}));

/**
 * POST /api/tax/prepare-document
 * Prepare tax documents (1099, quarterly estimate, etc.)
 */
taxRouter.post('/prepare-document', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { documentType, year } = (req as any).body;
  
  routeLogger.debug('Preparing tax document', { documentType, year });

  if (!documentType) {
    throw new ValidationError('documentType is required');
  }

  // Validate year if provided
  let yearNum = undefined;
  if (year !== undefined) {
    yearNum = parseInt(year);
    if (isNaN(yearNum) || yearNum < 1900 || yearNum > 2100) {
      throw new ValidationError('year must be a valid number between 1900 and 2100');
    }
  }

  // Validate and sanitize document type
  const validDocumentTypes = ['1099', 'quarterly-estimate', 'tax-summary'];
  if (!validDocumentTypes.includes(documentType)) {
    throw new ValidationError(`documentType must be one of: ${validDocumentTypes.join(', ')}`);
  }
  const sanitizedDocumentType = documentType as '1099' | 'quarterly-estimate' | 'tax-summary';

  const result = await prepareTaxDocument(sanitizedDocumentType, yearNum);

  routeLogger.info('Tax document prepared successfully');
  res.json({
    success: true,
    data: result,
  });
}));









