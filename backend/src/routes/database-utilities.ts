/**
 * Database Utilities Routes
 * Provides database maintenance and management endpoints
 */

import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import prisma from '../lib/prisma';

export const databaseUtilitiesRouter = Router();

// More lenient rate limiter for admin database utilities (60 requests per minute)
const adminDatabaseRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // 60 requests per minute for admin operations
  message: 'Too many database utility requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

// Apply rate limiting first, then authentication
databaseUtilitiesRouter.use(adminDatabaseRateLimiter);
databaseUtilitiesRouter.use(authenticateApiKey);
databaseUtilitiesRouter.use(requireAdmin);

/**
 * GET /api/database-utilities/status
 * Get status of all database tables
 */
databaseUtilitiesRouter.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tables = [
      'part',
      'job',
      'customer',
      'user',
      'quote',
      'invoice',
      'timeCard',
      'email',
      'supplier',
      'supplierPart',
      'jobMaterial',
      'purchaseOrder',
      'supplierInvoice',
      'bankAccount',
      'bankTransaction',
      'complianceItem',
      'apiKey',
      'jobFile',
      'employeeLicense',
      'jobAssignment',
      'receipt',
      'costSavings',
    ];

    const statusPromises = tables.map(async (table) => {
      try {
        const count = await (prisma as any)[table].count();
        return {
          name: table,
          count,
          status: 'ok' as const,
        };
      } catch (error: any) {
        return {
          name: table,
          count: 0,
          status: 'error' as const,
          error: error.message,
        };
      }
    });

    const statuses = await Promise.all(statusPromises);

    // Get overall database health
    let dbHealth = 'healthy';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      dbHealth = 'error';
    }

    res.json({
      success: true,
      data: {
        overall: dbHealth,
        tables: statuses,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error getting database status:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to get database status',
      },
    });
  }
});

/**
 * POST /api/database-utilities/repair/:table
 * Repair/optimize a specific database table
 */
databaseUtilitiesRouter.post('/repair/:table', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table } = req.params;

    // Validate table name (prevent SQL injection)
    const validTables = [
      'part',
      'job',
      'customer',
      'user',
      'quote',
      'invoice',
      'timeCard',
      'email',
      'supplier',
      'supplierPart',
      'jobMaterial',
      'purchaseOrder',
      'supplierInvoice',
      'bankAccount',
      'bankTransaction',
      'complianceItem',
      'apiKey',
      'jobFile',
      'employeeLicense',
      'jobAssignment',
      'receipt',
      'costSavings',
    ];

    if (!validTables.includes(table)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TABLE',
          message: `Invalid table name: ${table}`,
        },
      });
    }

    // Perform table maintenance
    try {
      // VACUUM ANALYZE for PostgreSQL (optimize table)
      await prisma.$executeRawUnsafe(`VACUUM ANALYZE "${table}";`);
      
      // Reindex table
      await prisma.$executeRawUnsafe(`REINDEX TABLE "${table}";`);

      res.json({
        success: true,
        data: {
          table,
          message: `Table ${table} has been repaired and optimized`,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (repairError: any) {
      console.error(`Error repairing table ${table}:`, repairError);
      res.status(500).json({
        success: false,
        error: {
          code: 'REPAIR_ERROR',
          message: `Failed to repair table ${table}: ${repairError.message}`,
        },
      });
    }
  } catch (error: any) {
    console.error('Error in repair endpoint:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to repair table',
      },
    });
  }
});

/**
 * POST /api/database-utilities/clear/:table
 * Clear all data from a specific table (with confirmation)
 */
databaseUtilitiesRouter.post('/clear/:table', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table } = req.params;
    const { confirm } = req.body;

    console.log(`[DATABASE UTILITIES] Clear request for table: ${table}, confirm: ${confirm}`);

    // Require explicit confirmation
    if (confirm !== true && confirm !== 'true' && confirm !== 1) {
      console.log(`[DATABASE UTILITIES] Confirmation missing or invalid: ${JSON.stringify(confirm)}`);
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Confirmation required. Set confirm=true in request body.',
        },
      });
    }

    // Validate table name
    const validTables = [
      'part',
      'job',
      'customer',
      'user',
      'quote',
      'invoice',
      'timeCard',
      'email',
      'supplier',
      'supplierPart',
      'jobMaterial',
      'purchaseOrder',
      'supplierInvoice',
      'bankAccount',
      'bankTransaction',
      'complianceItem',
      'apiKey',
      'jobFile',
      'employeeLicense',
      'jobAssignment',
      'receipt',
      'costSavings',
    ];

    if (!validTables.includes(table)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TABLE',
          message: `Invalid table name: ${table}`,
        },
      });
    }

    // Prevent clearing critical tables without extra confirmation
    const criticalTables = ['user', 'apiKey'];
    if (criticalTables.includes(table)) {
      const { force } = req.body;
      if (force !== true && force !== 'true') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'EXTRA_CONFIRMATION_REQUIRED',
            message: `Table ${table} is critical. Set force=true to proceed.`,
          },
        });
      }
    }

    // Get count before clearing
    const beforeCount = await (prisma as any)[table].count();

    // Clear table
    try {
      await (prisma as any)[table].deleteMany({});

      res.json({
        success: true,
        data: {
          table,
          recordsDeleted: beforeCount,
          message: `Cleared ${beforeCount} records from ${table}`,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (clearError: any) {
      console.error(`Error clearing table ${table}:`, clearError);
      res.status(500).json({
        success: false,
        error: {
          code: 'CLEAR_ERROR',
          message: `Failed to clear table ${table}: ${clearError.message}`,
        },
      });
    }
  } catch (error: any) {
    console.error('Error in clear endpoint:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to clear table',
      },
    });
  }
});

/**
 * POST /api/database-utilities/optimize
 * Optimize entire database
 */
databaseUtilitiesRouter.post('/optimize', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { confirm } = req.body;

    if (confirm !== true && confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Confirmation required. Set confirm=true in request body.',
        },
      });
    }

    // VACUUM ANALYZE entire database
    await prisma.$executeRawUnsafe('VACUUM ANALYZE;');

    res.json({
      success: true,
      data: {
        message: 'Database has been optimized',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error optimizing database:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to optimize database',
      },
    });
  }
});

