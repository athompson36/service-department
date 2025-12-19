/**
 * Inventory API Routes
 * Handles inventory tracking and management
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, query, body } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getPartInventory,
  getAllInventory,
  adjustInventory,
  reserveInventory,
  releaseInventory,
  getInventoryTransactions,
  getLowStockParts,
} from '../services/inventoryTrackingService';

const inventoryRouter = Router();
const routeLogger = logger.withContext('InventoryRoutes');

// Apply authentication to all routes
inventoryRouter.use(requireAuth);

/**
 * GET /api/inventory/:partId
 * Get current inventory for a part
 */
inventoryRouter.get(
  '/:partId',
  [param('partId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;

    const inventory = await getPartInventory(partId);

    if (!inventory) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Part not found',
        },
      });
    }

    return res.json({
      data: inventory,
    });
  })
);

/**
 * GET /api/inventory
 * Get inventory for all parts
 */
inventoryRouter.get(
  '/',
  [
    query('category').optional().isString(),
    query('lowStockOnly').optional().isBoolean(),
    query('location').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { category, lowStockOnly, location } = req.query;

    const inventory = await getAllInventory({
      category: category as string | undefined,
      lowStockOnly: lowStockOnly === 'true',
      location: location as string | undefined,
    });

    routeLogger.info('Inventory retrieved', {
      userId: req.user?.id,
      count: inventory.length,
    });

    return res.json({
      data: inventory,
      meta: {
        count: inventory.length,
      },
    });
  })
);

/**
 * GET /api/inventory/low-stock
 * Get low stock parts
 */
inventoryRouter.get(
  '/low-stock',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const lowStock = await getLowStockParts();

    return res.json({
      data: lowStock,
      meta: {
        count: lowStock.length,
      },
    });
  })
);

/**
 * PATCH /api/inventory/:partId/adjust
 * Adjust inventory (manual count)
 */
inventoryRouter.patch(
  '/:partId/adjust',
  [
    param('partId').isString().notEmpty(),
    body('newQuantity').isFloat({ min: 0 }),
    body('notes').optional().isString(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { newQuantity, notes } = req.body;

    const inventory = await adjustInventory(
      partId,
      newQuantity,
      notes,
      req.user?.id
    );

    routeLogger.info('Inventory adjusted', {
      userId: req.user?.id,
      partId,
      newQuantity,
    });

    return res.json({
      data: inventory,
      message: 'Inventory adjusted successfully',
    });
  })
);

/**
 * POST /api/inventory/:partId/reserve
 * Reserve inventory for a job
 */
inventoryRouter.post(
  '/:partId/reserve',
  [
    param('partId').isString().notEmpty(),
    body('quantity').isFloat({ min: 0.01 }),
    body('jobId').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { quantity, jobId } = req.body;

    const inventory = await reserveInventory(partId, quantity, jobId);

    routeLogger.info('Inventory reserved', {
      userId: req.user?.id,
      partId,
      quantity,
      jobId,
    });

    return res.json({
      data: inventory,
      message: 'Inventory reserved successfully',
    });
  })
);

/**
 * POST /api/inventory/:partId/release
 * Release reserved inventory
 */
inventoryRouter.post(
  '/:partId/release',
  [
    param('partId').isString().notEmpty(),
    body('quantity').isFloat({ min: 0.01 }),
    body('jobId').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { quantity, jobId } = req.body;

    const inventory = await releaseInventory(partId, quantity, jobId);

    routeLogger.info('Inventory released', {
      userId: req.user?.id,
      partId,
      quantity,
      jobId,
    });

    return res.json({
      data: inventory,
      message: 'Inventory released successfully',
    });
  })
);

/**
 * GET /api/inventory/:partId/transactions
 * Get inventory transactions for a part
 */
inventoryRouter.get(
  '/:partId/transactions',
  [
    param('partId').isString().notEmpty(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('type').optional().isIn(['purchase', 'usage', 'adjustment', 'transfer', 'return']),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;
    const { startDate, endDate, type, limit } = req.query;

    const transactions = await getInventoryTransactions(partId, {
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      type: type as any,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: transactions,
      meta: {
        count: transactions.length,
      },
    });
  })
);

export default inventoryRouter;

