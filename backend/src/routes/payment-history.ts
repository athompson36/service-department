/**
 * Payment History API Routes
 * Enhanced payment history tracking and reporting
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { query, param } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getPaymentHistory,
  getCustomerPaymentHistory,
  getJobPaymentHistory,
  getPaymentHistorySummary,
} from '../services/paymentHistoryService';

const paymentHistoryRouter = Router();
const routeLogger = logger.withContext('PaymentHistoryRoutes');

// Apply authentication to all routes
paymentHistoryRouter.use(requireAuth);

/**
 * GET /api/payment-history
 * Get comprehensive payment history
 */
paymentHistoryRouter.get(
  '/',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('type').optional().isIn(['customer', 'supplier', 'all']),
    query('customerId').optional().isString(),
    query('supplierId').optional().isString(),
    query('jobId').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
    query('offset').optional().isInt({ min: 0 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const {
      startDate,
      endDate,
      type,
      customerId,
      supplierId,
      jobId,
      limit,
      offset,
    } = req.query;

    const result = await getPaymentHistory({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      type: type as 'customer' | 'supplier' | 'all' | undefined,
      customerId: customerId as string | undefined,
      supplierId: supplierId as string | undefined,
      jobId: jobId as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      offset: offset ? parseInt(offset as string, 10) : undefined,
    });

    routeLogger.info('Payment history retrieved', {
      userId: req.user?.id,
      paymentCount: result.payments.length,
      total: result.total,
    });

    return res.json({
      data: result.payments,
      summary: result.summary,
      meta: {
        total: result.total,
        count: result.payments.length,
        limit: limit ? parseInt(limit as string, 10) : 100,
        offset: offset ? parseInt(offset as string, 10) : 0,
      },
    });
  })
);

/**
 * GET /api/payment-history/summary
 * Get payment history summary for a date range
 */
paymentHistoryRouter.get(
  '/summary',
  [
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const summary = await getPaymentHistorySummary(
      startDate as Date,
      endDate as Date
    );

    return res.json({
      data: summary,
    });
  })
);

/**
 * GET /api/payment-history/customer/:customerId
 * Get payment history for a specific customer
 */
paymentHistoryRouter.get(
  '/customer/:customerId',
  [
    param('customerId').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { startDate, endDate, limit } = req.query;

    const payments = await getCustomerPaymentHistory(customerId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: payments,
      meta: {
        count: payments.length,
      },
    });
  })
);

/**
 * GET /api/payment-history/job/:jobId
 * Get payment history for a specific job
 */
paymentHistoryRouter.get(
  '/job/:jobId',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const history = await getJobPaymentHistory(jobId);

    routeLogger.info('Job payment history retrieved', {
      userId: req.user?.id,
      jobId,
    });

    return res.json({
      data: history,
    });
  })
);

export default paymentHistoryRouter;

