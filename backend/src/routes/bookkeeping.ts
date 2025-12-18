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

export const bookkeepingRouter = Router();

// All routes require authentication
bookkeepingRouter.use(authenticateApiKey);

/**
 * POST /api/bookkeeping/categorize
 * Categorize a transaction using AI
 */
bookkeepingRouter.post('/categorize', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { description, amount, type, date } = req.body;

    if (!description || amount === undefined || !type || !date) {
      return res.status(400).json({
        success: false,
        error: { message: 'description, amount, type, and date are required' },
      });
    }

    const result = await categorizeTransaction({
      description,
      amount: parseFloat(amount),
      type,
      date: new Date(date),
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error categorizing transaction:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to categorize transaction' },
    });
  }
});

/**
 * POST /api/bookkeeping/reconcile
 * Reconcile transactions for a period
 */
bookkeepingRouter.post('/reconcile', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { message: 'startDate and endDate are required' },
      });
    }

    const result = await reconcileTransactions(new Date(startDate), new Date(endDate));

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error reconciling transactions:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to reconcile transactions' },
    });
  }
});

/**
 * POST /api/bookkeeping/report
 * Generate a financial report
 */
bookkeepingRouter.post('/report', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate, reportType } = req.body;

    if (!startDate || !endDate || !reportType) {
      return res.status(400).json({
        success: false,
        error: { message: 'startDate, endDate, and reportType are required' },
      });
    }

    const result = await generateFinancialReport(
      new Date(startDate),
      new Date(endDate),
      reportType
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error generating financial report:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to generate financial report' },
    });
  }
});

/**
 * GET /api/bookkeeping/trends
 * Analyze financial trends
 */
bookkeepingRouter.get('/trends', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const months = parseInt(req.query.months as string) || 12;

    const result = await analyzeFinancialTrends(months);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error analyzing financial trends:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to analyze financial trends' },
    });
  }
});









