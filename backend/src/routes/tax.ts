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
taxRouter.post('/calculate-sales-tax', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { amount, state, city } = req.body;

    if (!amount || !state) {
      return res.status(400).json({
        success: false,
        error: { message: 'amount and state are required' },
      });
    }

    const result = await calculateSalesTax(parseFloat(amount), state, city);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error calculating sales tax:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to calculate sales tax' },
    });
  }
});

/**
 * POST /api/tax/categorize-expense
 * Categorize an expense for tax purposes
 */
taxRouter.post('/categorize-expense', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { description, amount, category } = req.body;

    if (!description || amount === undefined || !category) {
      return res.status(400).json({
        success: false,
        error: { message: 'description, amount, and category are required' },
      });
    }

    const result = await categorizeTaxExpense({
      description,
      amount: parseFloat(amount),
      category,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error categorizing tax expense:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to categorize tax expense' },
    });
  }
});

/**
 * POST /api/tax/summary
 * Generate tax summary for a period
 */
taxRouter.post('/summary', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { message: 'startDate and endDate are required' },
      });
    }

    const result = await generateTaxSummary(new Date(startDate), new Date(endDate));

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error generating tax summary:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to generate tax summary' },
    });
  }
});

/**
 * POST /api/tax/prepare-document
 * Prepare tax documents (1099, quarterly estimate, etc.)
 */
taxRouter.post('/prepare-document', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { documentType, year } = req.body;

    if (!documentType) {
      return res.status(400).json({
        success: false,
        error: { message: 'documentType is required' },
      });
    }

    const result = await prepareTaxDocument(documentType, year);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error preparing tax document:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to prepare tax document' },
    });
  }
});









