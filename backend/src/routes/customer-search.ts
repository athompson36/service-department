/**
 * Enhanced Customer Search API Routes
 * Advanced customer search endpoints
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  searchCustomers,
  getCustomerSuggestions,
  findPotentialDuplicates,
  getRecentCustomers,
} from '../services/customerSearchService';

const searchRouter = Router();
const routeLogger = logger.withContext('CustomerSearchRoutes');

// Apply authentication to all routes
searchRouter.use(requireAuth);

/**
 * GET /api/customer-search
 * Advanced customer search
 */
searchRouter.get(
  '/',
  [
    query('query').optional().isString(),
    query('phone').optional().isString(),
    query('email').optional().isString(),
    query('hasJobs').optional().isBoolean(),
    query('minJobCount').optional().isInt({ min: 0 }),
    query('lastJobAfter').optional().isISO8601().toDate(),
    query('lastJobBefore').optional().isISO8601().toDate(),
    query('minRevenue').optional().isFloat({ min: 0 }),
    query('maxRevenue').optional().isFloat({ min: 0 }),
    query('city').optional().isString(),
    query('state').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
    query('fuzzy').optional().isBoolean(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const {
      query: searchQuery,
      phone,
      email,
      hasJobs,
      minJobCount,
      lastJobAfter,
      lastJobBefore,
      minRevenue,
      maxRevenue,
      city,
      state,
      limit,
      fuzzy,
    } = req.query;

    const results = await searchCustomers({
      query: searchQuery as string | undefined,
      phone: phone as string | undefined,
      email: email as string | undefined,
      hasJobs: hasJobs === 'true' ? true : hasJobs === 'false' ? false : undefined,
      minJobCount: minJobCount ? parseInt(minJobCount as string, 10) : undefined,
      lastJobAfter: lastJobAfter as Date | undefined,
      lastJobBefore: lastJobBefore as Date | undefined,
      minRevenue: minRevenue ? parseFloat(minRevenue as string) : undefined,
      maxRevenue: maxRevenue ? parseFloat(maxRevenue as string) : undefined,
      city: city as string | undefined,
      state: state as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      fuzzy: fuzzy === 'true',
    });

    routeLogger.info('Customer search completed', {
      userId: req.user?.id,
      query: searchQuery,
      resultCount: results.length,
    });

    return res.json({
      data: results,
      meta: {
        count: results.length,
      },
    });
  })
);

/**
 * GET /api/customer-search/suggestions
 * Get customer suggestions for autocomplete
 */
searchRouter.get(
  '/suggestions',
  [
    query('query').isString().notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { query: searchQuery, limit } = req.query;

    const suggestions = await getCustomerSuggestions(
      searchQuery as string,
      limit ? parseInt(limit as string, 10) : 10
    );

    return res.json({
      data: suggestions,
      meta: {
        count: suggestions.length,
      },
    });
  })
);

/**
 * GET /api/customer-search/duplicates
 * Find potential duplicate customers
 */
searchRouter.get(
  '/duplicates',
  [
    query('name').optional().isString(),
    query('phone').optional().isString(),
    query('email').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { name, phone, email } = req.query;

    if (!name && !phone && !email) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'At least one of name, phone, or email is required',
        },
      });
    }

    const duplicates = await findPotentialDuplicates(
      name as string | undefined,
      phone as string | undefined,
      email as string | undefined
    );

    return res.json({
      data: duplicates,
      meta: {
        count: duplicates.length,
      },
    });
  })
);

/**
 * GET /api/customer-search/recent
 * Get recent customers
 */
searchRouter.get(
  '/recent',
  [
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('days').optional().isInt({ min: 1, max: 365 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { limit, days } = req.query;

    const recent = await getRecentCustomers(
      limit ? parseInt(limit as string, 10) : 10,
      days ? parseInt(days as string, 10) : 30
    );

    return res.json({
      data: recent,
      meta: {
        count: recent.length,
      },
    });
  })
);

export default searchRouter;

