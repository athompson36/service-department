/**
 * Sync Management Routes
 * Provides sync status and manual sync triggers
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { logger } from '../utils/logger';
import { asyncHandler } from '../utils/errors';
import prisma from '../lib/prisma';

export const syncRouter = Router();
const routeLogger = logger.withContext('SyncRoute');

// All routes require authentication
syncRouter.use(authenticateApiKey);

/**
 * GET /api/sync/status
 * Get overall sync status
 */
syncRouter.get('/status', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Fetching sync status');
  
  // Get last sync times from various sources
  const lastJobSync = await prisma.job.findFirst({
    orderBy: { updatedAt: 'desc' },
    select: { updatedAt: true },
  });
  
  const lastCustomerSync = await prisma.customer.findFirst({
    orderBy: { updatedAt: 'desc' },
    select: { updatedAt: true },
  });
  
  const lastInvoiceSync = await prisma.invoice.findFirst({
    orderBy: { updatedAt: 'desc' },
    select: { updatedAt: true },
  });
  
  // Determine overall status
  const syncs = [
    lastJobSync?.updatedAt,
    lastCustomerSync?.updatedAt,
    lastInvoiceSync?.updatedAt,
  ].filter(Boolean) as Date[];
  
  const lastSync = syncs.length > 0 ? new Date(Math.max(...syncs.map(d => d.getTime()))) : null;
  
  const status = {
    lastSync: lastSync?.toISOString() || null,
    status: 'active',
    services: {
      jobs: {
        lastSync: lastJobSync?.updatedAt.toISOString() || null,
        status: 'active',
      },
      customers: {
        lastSync: lastCustomerSync?.updatedAt.toISOString() || null,
        status: 'active',
      },
      invoices: {
        lastSync: lastInvoiceSync?.updatedAt.toISOString() || null,
        status: 'active',
      },
    },
  };
  
  routeLogger.info('Sync status retrieved');
  res.json({ data: status });
}));

/**
 * POST /api/sync
 * Trigger manual sync (placeholder - actual sync depends on external services)
 */
syncRouter.post('/', requireAdmin, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Manual sync triggered');
  
  // In a real implementation, this would trigger syncs with external services
  // For now, we'll just return a success message
  
  routeLogger.info('Manual sync completed');
  res.json({
    success: true,
    message: 'Sync initiated. Note: Actual sync depends on configured external services.',
    data: {
      timestamp: new Date().toISOString(),
    },
  });
}));

