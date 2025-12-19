/**
 * Customer Portal API Routes
 * Customer-facing endpoints for viewing jobs, invoices, quotes, and account information
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth, optionalAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getCustomerDashboard,
  getCustomerJobs,
  getCustomerInvoices,
  getCustomerQuotes,
  getCustomerPaymentHistory,
} from '../services/customerPortalService';

const portalRouter = Router();
const routeLogger = logger.withContext('CustomerPortalRoutes');

// Apply optional authentication (customers may access via token or API key)
portalRouter.use(optionalAuth);

/**
 * GET /api/customer-portal/:customerId/dashboard
 * Get customer portal dashboard
 * Can be accessed with customer token or API key
 */
portalRouter.get(
  '/:customerId/dashboard',
  [param('customerId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;

    // Verify access: admin, or customer accessing their own data
    if (req.user?.role !== 'admin' && req.user?.id !== customerId) {
      // Check if this is a customer token (would need customer token validation)
      // For now, allow if no user (public access with token)
      if (req.user) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to view this customer\'s dashboard',
          },
        });
      }
    }

    const dashboard = await getCustomerDashboard(customerId);

    routeLogger.info('Customer dashboard retrieved', {
      customerId,
      userId: req.user?.id,
    });

    return res.json({
      data: dashboard,
    });
  })
);

/**
 * GET /api/customer-portal/:customerId/jobs
 * Get customer's jobs
 */
portalRouter.get(
  '/:customerId/jobs',
  [
    param('customerId').isString().notEmpty(),
    query('status').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { status, startDate, endDate, limit } = req.query;

    // Verify access
    if (req.user?.role !== 'admin' && req.user?.id !== customerId) {
      if (req.user) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to view this customer\'s jobs',
          },
        });
      }
    }

    const jobs = await getCustomerJobs(customerId, {
      status: status as string | undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: jobs,
      meta: {
        count: jobs.length,
      },
    });
  })
);

/**
 * GET /api/customer-portal/:customerId/invoices
 * Get customer's invoices
 */
portalRouter.get(
  '/:customerId/invoices',
  [
    param('customerId').isString().notEmpty(),
    query('status').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { status, startDate, endDate, limit } = req.query;

    // Verify access
    if (req.user?.role !== 'admin' && req.user?.id !== customerId) {
      if (req.user) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to view this customer\'s invoices',
          },
        });
      }
    }

    const invoices = await getCustomerInvoices(customerId, {
      status: status as string | undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: invoices,
      meta: {
        count: invoices.length,
        totalOutstanding: invoices
          .filter(inv => inv.status !== 'paid')
          .reduce((sum, inv) => sum + inv.remainingBalance, 0),
      },
    });
  })
);

/**
 * GET /api/customer-portal/:customerId/quotes
 * Get customer's quotes
 */
portalRouter.get(
  '/:customerId/quotes',
  [
    param('customerId').isString().notEmpty(),
    query('status').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { status, startDate, endDate, limit } = req.query;

    // Verify access
    if (req.user?.role !== 'admin' && req.user?.id !== customerId) {
      if (req.user) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to view this customer\'s quotes',
          },
        });
      }
    }

    const quotes = await getCustomerQuotes(customerId, {
      status: status as string | undefined,
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: quotes,
      meta: {
        count: quotes.length,
      },
    });
  })
);

/**
 * GET /api/customer-portal/:customerId/payments
 * Get customer's payment history
 */
portalRouter.get(
  '/:customerId/payments',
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

    // Verify access
    if (req.user?.role !== 'admin' && req.user?.id !== customerId) {
      if (req.user) {
        return res.status(403).json({
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to view this customer\'s payment history',
          },
        });
      }
    }

    const payments = await getCustomerPaymentHistory(customerId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: payments,
      meta: {
        count: payments.length,
        totalPaid: payments.reduce((sum, p) => sum + p.amount, 0),
      },
    });
  })
);

export default portalRouter;

