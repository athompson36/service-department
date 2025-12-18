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

export const taxRouter = Router();

// All routes require authentication
taxRouter.use(authenticateApiKey);

/**
 * POST /api/tax/calculate-sales-tax
 * Calculate sales tax for an amount
 */
taxRouter.post('/calculate-sales-tax', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { amount, state, city } = req.body;
  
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
  if (!validateState(sanitizedState)) {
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
  const { description, amount, category } = req.body;
  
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
  const { startDate, endDate } = req.body;
  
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
  const { documentType, year } = req.body;
  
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

  // Sanitize document type
  const sanitizedDocumentType = sanitizeString(documentType, 50);

  const result = await prepareTaxDocument(sanitizedDocumentType, yearNum);

  routeLogger.info('Tax document prepared successfully');
  res.json({
    success: true,
    data: result,
  });
}));









