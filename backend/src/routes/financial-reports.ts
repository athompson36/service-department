/**
 * Financial Reports API Routes
 * Handles comprehensive financial reporting
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  generateFinancialReport,
  generateProfitLossStatement,
  generateBalanceSheet,
} from '../services/financialReportingService';

const financialReportsRouter = Router();
const routeLogger = logger.withContext('FinancialReportsRoutes');

// Apply authentication to all routes
financialReportsRouter.use(requireAuth);

/**
 * GET /api/financial-reports/comprehensive
 * Generate comprehensive financial report
 */
financialReportsRouter.get(
  '/comprehensive',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const report = await generateFinancialReport(
      startDate as Date,
      endDate as Date
    );

    routeLogger.info('Financial report generated', {
      userId: req.user?.id,
      startDate,
      endDate,
    });

    return res.json({
      data: report,
    });
  })
);

/**
 * GET /api/financial-reports/profit-loss
 * Generate profit & loss statement
 */
financialReportsRouter.get(
  '/profit-loss',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const statement = await generateProfitLossStatement(
      startDate as Date,
      endDate as Date
    );

    return res.json({
      data: statement,
    });
  })
);

/**
 * GET /api/financial-reports/balance-sheet
 * Generate balance sheet
 */
financialReportsRouter.get(
  '/balance-sheet',
  [
    query('asOfDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { asOfDate } = req.query;

    const balanceSheet = await generateBalanceSheet(asOfDate as Date);

    return res.json({
      data: balanceSheet,
    });
  })
);

export default financialReportsRouter;

