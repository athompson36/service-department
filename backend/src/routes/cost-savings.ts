/**
 * Cost Savings Routes
 * Track and report money saved by the app
 */

import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import {
  calculateMonthlySavings,
  getMonthlySavingsSummary,
  saveCostSavings,
  initializeDefaultSavings,
} from '../services/costSavingsService';
import { sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

export const costSavingsRouter = Router();
const routeLogger = logger.withContext('CostSavingsRoute');

// All routes require authentication
costSavingsRouter.use(authenticateApiKey);

/**
 * GET /api/cost-savings/summary
 * Get monthly savings summary
 */
costSavingsRouter.get('/summary', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Fetching cost savings summary');
  
  const summary = await getMonthlySavingsSummary();
  
  routeLogger.info('Cost savings summary fetched successfully');
  res.json({
    success: true,
    data: summary,
  });
}));

/**
 * GET /api/cost-savings/monthly
 * Get total monthly savings (simple endpoint)
 */
costSavingsRouter.get('/monthly', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Calculating monthly savings');
  
  const total = await calculateMonthlySavings();
  
  routeLogger.info('Monthly savings calculated successfully', { total });
  res.json({
    success: true,
    data: { totalMonthly: total },
  });
}));

/**
 * GET /api/cost-savings
 * List all cost savings records
 */
costSavingsRouter.get('/', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { category, isActive, limit, offset } = (req as any).query;
  
  routeLogger.debug('Fetching cost savings records', { category, isActive, limit, offset });

  const where: any = {};
  if (category) {
    const sanitizedCategory = sanitizeString(category as string, 100);
    where.category = sanitizedCategory;
  }
  if (isActive !== undefined) where.isActive = isActive === 'true';

  // Validate limit and offset
  const limitNum = limit ? parseInt(limit as string) : 100;
  const offsetNum = offset ? parseInt(offset as string) : 0;

  if (isNaN(limitNum) || limitNum < 1 || limitNum > 1000) {
    throw new ValidationError('limit must be a number between 1 and 1000');
  }
  if (isNaN(offsetNum) || offsetNum < 0) {
    throw new ValidationError('offset must be a non-negative number');
  }

  const savings = await prisma.costSavings.findMany({
    where,
    orderBy: {
      createdAt: 'desc',
    },
    take: limitNum,
    skip: offsetNum,
  });

  routeLogger.info(`Fetched ${savings.length} cost savings records`);
  res.json({
    success: true,
    data: savings,
  });
}));

/**
 * POST /api/cost-savings
 * Create a new cost savings record (admin only)
 */
costSavingsRouter.post('/', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const {
    category,
    description,
    amount,
    calculationMethod,
    source,
    period,
    startDate,
    endDate,
    notes,
  } = (req as any).body;
  
  routeLogger.debug('Creating cost savings record', { category, description, amount });

  if (!category || !description || amount === undefined) {
    throw new ValidationError('category, description, and amount are required');
  }

  const amountNum = parseFloat(amount);
  if (isNaN(amountNum) || amountNum < 0) {
    throw new ValidationError('amount must be a positive number');
  }

  // Validate dates if provided
  let startDateObj = new Date();
  if (startDate) {
    startDateObj = new Date(startDate);
    if (isNaN(startDateObj.getTime())) {
      throw new ValidationError('Invalid startDate format');
    }
  }

  let endDateObj = undefined;
  if (endDate) {
    endDateObj = new Date(endDate);
    if (isNaN(endDateObj.getTime())) {
      throw new ValidationError('Invalid endDate format');
    }
    if (endDateObj < startDateObj) {
      throw new ValidationError('endDate must be after startDate');
    }
  }

  // Sanitize inputs
  const sanitizedCategory = sanitizeString(category, 100);
  const sanitizedDescription = sanitizeString(description, 500);
  const sanitizedCalculationMethod = calculationMethod ? sanitizeString(calculationMethod, 100) : undefined;
  const sanitizedSource = source ? sanitizeString(source, 100) : undefined;
  
  // Validate period
  const validPeriods = ['monthly', 'yearly', 'one_time'];
  const sanitizedPeriod = period && validPeriods.includes(period) 
    ? (period as 'monthly' | 'yearly' | 'one_time')
    : 'monthly';
  const sanitizedNotes = notes ? sanitizeString(notes, 1000) : undefined;

  const saving = await saveCostSavings({
    category: sanitizedCategory,
    description: sanitizedDescription,
    amount: amountNum,
    calculationMethod: sanitizedCalculationMethod,
    source: sanitizedSource,
    period: sanitizedPeriod,
    startDate: startDateObj,
    endDate: endDateObj,
    notes: sanitizedNotes,
    createdBy: req.user?.id,
  });

  routeLogger.info(`Cost savings record created: ${saving.id}`);
  res.json({
    success: true,
    data: saving,
    message: 'Cost savings record created successfully',
  });
}));

/**
 * PUT /api/cost-savings/:id
 * Update a cost savings record (admin only)
 */
costSavingsRouter.put('/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;
    const {
      category,
      description,
      amount,
      calculationMethod,
      source,
      period,
      startDate,
      endDate,
      isActive,
      notes,
    } = (req as any).body;

    const updateData: any = {};
    if (category) updateData.category = category;
    if (description) updateData.description = description;
    if (amount !== undefined) updateData.amount = amount;
    if (calculationMethod !== undefined) updateData.calculationMethod = calculationMethod;
    if (source !== undefined) updateData.source = source;
    if (period) updateData.period = period;
    if (startDate) updateData.startDate = new Date(startDate);
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (notes !== undefined) updateData.notes = notes;

    const saving = await prisma.costSavings.update({
      where: { id },
      data: updateData,
    });

    res.json({
      success: true,
      data: saving,
      message: 'Cost savings record updated successfully',
    });
  } catch (error: any) {
    console.error('Error updating cost savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to update cost savings record' },
    });
  }
});

/**
 * DELETE /api/cost-savings/:id
 * Delete a cost savings record (admin only)
 */
costSavingsRouter.delete('/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = (req as any).params;

    await prisma.costSavings.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Cost savings record deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting cost savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to delete cost savings record' },
    });
  }
});

/**
 * POST /api/cost-savings/initialize
 * Initialize default cost savings (admin only, one-time setup)
 */
costSavingsRouter.post('/initialize', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await initializeDefaultSavings(req.user?.id);
    res.json({
      success: true,
      message: 'Default cost savings initialized successfully',
    });
  } catch (error: any) {
    console.error('Error initializing cost savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to initialize cost savings' },
    });
  }
});

