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

export const costSavingsRouter = Router();

console.log('[Cost Savings Router] Initializing router...');

// All routes require authentication
costSavingsRouter.use(authenticateApiKey);

/**
 * GET /api/cost-savings/summary
 * Get monthly savings summary
 */
costSavingsRouter.get('/summary', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const summary = await getMonthlySavingsSummary();
    res.json({
      success: true,
      data: summary,
    });
  } catch (error: any) {
    console.error('Error fetching cost savings summary:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to fetch cost savings summary' },
    });
  }
});

/**
 * GET /api/cost-savings/monthly
 * Get total monthly savings (simple endpoint)
 */
costSavingsRouter.get('/monthly', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const total = await calculateMonthlySavings();
    res.json({
      success: true,
      data: { totalMonthly: total },
    });
  } catch (error: any) {
    console.error('Error calculating monthly savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to calculate monthly savings' },
    });
  }
});

/**
 * GET /api/cost-savings
 * List all cost savings records
 */
costSavingsRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { category, isActive, limit, offset } = req.query;

    const where: any = {};
    if (category) where.category = category;
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const savings = await prisma.costSavings.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
      take: limit ? parseInt(limit as string) : 100,
      skip: offset ? parseInt(offset as string) : 0,
    });

    res.json({
      success: true,
      data: savings,
    });
  } catch (error: any) {
    console.error('Error fetching cost savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to fetch cost savings' },
    });
  }
});

/**
 * POST /api/cost-savings
 * Create a new cost savings record (admin only)
 */
costSavingsRouter.post('/', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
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
    } = req.body;

    if (!category || !description || amount === undefined) {
      return res.status(400).json({
        success: false,
        error: { message: 'category, description, and amount are required' },
      });
    }

    const saving = await saveCostSavings({
      category,
      description,
      amount: parseFloat(amount),
      calculationMethod,
      source,
      period: period || 'monthly',
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : undefined,
      notes,
      createdBy: req.user?.id,
    });

    res.json({
      success: true,
      data: saving,
      message: 'Cost savings record created successfully',
    });
  } catch (error: any) {
    console.error('Error creating cost savings:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to create cost savings record' },
    });
  }
});

/**
 * PUT /api/cost-savings/:id
 * Update a cost savings record (admin only)
 */
costSavingsRouter.put('/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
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
    } = req.body;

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
    const { id } = req.params;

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

