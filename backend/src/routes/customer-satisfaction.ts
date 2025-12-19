/**
 * Customer Satisfaction API Routes
 * Handles customer satisfaction tracking and ratings
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  recordSatisfactionRating,
  getCustomerSatisfactionSummary,
  getAllCustomersSatisfaction,
  getCustomersRequiringFollowUp,
  recordFollowUp,
} from '../services/customerSatisfactionService';

const satisfactionRouter = Router();
const routeLogger = logger.withContext('CustomerSatisfactionRoutes');

// Apply authentication to all routes
satisfactionRouter.use(requireAuth);

/**
 * POST /api/customer-satisfaction/:customerId/rating
 * Record a customer satisfaction rating
 */
satisfactionRouter.post(
  '/:customerId/rating',
  [
    param('customerId').isString().notEmpty(),
    body('jobId').optional().isString(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('category').isIn(['overall', 'quality', 'timeliness', 'communication', 'pricing', 'cleanup']),
    body('comment').optional().isString(),
    body('submittedBy').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;
    const { jobId, rating, category, comment, submittedBy } = req.body;

    const ratingRecord = await recordSatisfactionRating(customerId, {
      jobId,
      rating,
      category,
      comment,
      submittedBy: submittedBy || req.user?.id,
    });

    routeLogger.info('Satisfaction rating recorded', {
      userId: req.user?.id,
      customerId,
      rating,
      category,
    });

    return res.status(201).json({
      data: ratingRecord,
      message: 'Satisfaction rating recorded',
    });
  })
);

/**
 * GET /api/customer-satisfaction/:customerId
 * Get satisfaction summary for a customer
 */
satisfactionRouter.get(
  '/:customerId',
  [param('customerId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { customerId } = req.params;

    const summary = await getCustomerSatisfactionSummary(customerId);

    if (!summary) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Customer not found',
        },
      });
    }

    return res.json({
      data: summary,
    });
  })
);

/**
 * GET /api/customer-satisfaction
 * Get all customers with satisfaction ratings
 */
satisfactionRouter.get(
  '/',
  [
    query('minRating').optional().isInt({ min: 1, max: 5 }),
    query('maxRating').optional().isInt({ min: 1, max: 5 }),
    query('category').optional().isIn(['overall', 'quality', 'timeliness', 'communication', 'pricing', 'cleanup']),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { minRating, maxRating, category, limit } = req.query;

    const summaries = await getAllCustomersSatisfaction({
      minRating: minRating ? parseInt(minRating as string, 10) : undefined,
      maxRating: maxRating ? parseInt(maxRating as string, 10) : undefined,
      category: category as any,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: summaries,
      meta: {
        count: summaries.length,
      },
    });
  })
);

/**
 * GET /api/customer-satisfaction/follow-up
 * Get customers requiring follow-up (low ratings)
 */
satisfactionRouter.get(
  '/follow-up',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const customers = await getCustomersRequiringFollowUp();

    routeLogger.info('Customers requiring follow-up retrieved', {
      userId: req.user?.id,
      count: customers.length,
    });

    return res.json({
      data: customers,
      meta: {
        count: customers.length,
      },
    });
  })
);

/**
 * POST /api/customer-satisfaction/rating/:ratingId/follow-up
 * Record follow-up for a rating
 */
satisfactionRouter.post(
  '/rating/:ratingId/follow-up',
  [
    param('ratingId').isString().notEmpty(),
    body('notes').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { ratingId } = req.params;
    const { notes } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'User ID required',
        },
      });
    }

    await recordFollowUp(ratingId, notes, req.user.id);

    routeLogger.info('Follow-up recorded', {
      userId: req.user.id,
      ratingId,
    });

    return res.json({
      message: 'Follow-up recorded successfully',
    });
  })
);

export default satisfactionRouter;

