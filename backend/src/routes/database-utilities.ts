/**
 * Database Utilities Routes
 * Provides database maintenance and management endpoints
 */

import { Router, Request, Response } from 'express';
import { authenticateApiKey, AuthenticatedRequest } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import prisma from '../lib/prisma';
import { exec, execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { sanitizeString } from '../utils/validation';
import { logger } from '../utils/logger';
import { asyncHandler, ValidationError } from '../utils/errors';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

const PRISMA_TO_PG_TABLE: Record<string, string> = {
  part: 'parts',
  job: 'jobs',
  customer: 'customers',
  user: 'users',
  quote: 'quotes',
  invoice: 'invoices',
  timeCard: 'time_cards',
  email: 'emails',
  supplier: 'suppliers',
  supplierPart: 'supplier_parts',
  jobMaterial: 'job_materials',
  purchaseOrder: 'purchase_orders',
  supplierInvoice: 'supplier_invoices',
  bankAccount: 'bank_accounts',
  bankTransaction: 'bank_transactions',
  complianceItem: 'compliance_items',
  apiKey: 'api_keys',
  jobFile: 'job_files',
  employeeLicense: 'employee_licenses',
  jobAssignment: 'job_assignments',
  receipt: 'receipts',
  costSavings: 'cost_savings',
};

function resolveSafeBackupPath(backupDir: string, backupFile: string): string {
  if (typeof backupFile !== 'string' || !backupFile) {
    throw new ValidationError('Invalid backup filename');
  }
  const baseName = path.basename(backupFile);
  if (baseName !== backupFile || !/^backup_[a-zA-Z0-9._-]+\.sql$/.test(baseName)) {
    throw new ValidationError('Invalid backup filename format');
  }
  const resolvedDir = path.resolve(backupDir);
  const resolvedPath = path.resolve(resolvedDir, baseName);
  if (!resolvedPath.startsWith(resolvedDir + path.sep)) {
    throw new ValidationError('Invalid backup file path');
  }
  return resolvedPath;
}

export const databaseUtilitiesRouter = Router();
const routeLogger = logger.withContext('DatabaseUtilitiesRoute');

// Apply authentication (no rate limiting)
databaseUtilitiesRouter.use(authenticateApiKey);
databaseUtilitiesRouter.use(requireAdmin);

/**
 * GET /api/database-utilities/status
 * Get status of all database tables
 */
databaseUtilitiesRouter.get('/status', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.debug('Getting database status');
  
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
      routeLogger.warn(`Error counting table: ${table}`, { error: error.message });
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
    routeLogger.warn('Database health check failed', { error: (error as Error).message });
  }

  routeLogger.info('Database status retrieved successfully');
  res.json({
    success: true,
    data: {
      overall: dbHealth,
      tables: statuses,
      timestamp: new Date().toISOString(),
    },
  });
}));

/**
 * POST /api/database-utilities/repair/:table
 * Repair/optimize a specific database table
 */
databaseUtilitiesRouter.post('/repair/:table', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { table } = (req as any).params;
  
  routeLogger.debug(`Repairing database table: ${table}`);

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

  // Sanitize table name
  const sanitizedTable = sanitizeString(table, 50);
  if (!validTables.includes(sanitizedTable)) {
    throw new ValidationError(`Invalid table name: ${sanitizedTable}`);
  }

  // Perform table maintenance using validated PostgreSQL table name
  const pgTable = PRISMA_TO_PG_TABLE[sanitizedTable];
  if (!pgTable) {
    throw new ValidationError(`Invalid table name: ${sanitizedTable}`);
  }
  // VACUUM ANALYZE for PostgreSQL (optimize table)
  await prisma.$executeRawUnsafe(`VACUUM ANALYZE "${pgTable}";`);
  
  // Reindex table
  await prisma.$executeRawUnsafe(`REINDEX TABLE "${pgTable}";`);

  res.json({
    success: true,
    data: {
      table,
      message: `Table ${table} has been repaired and optimized`,
      timestamp: new Date().toISOString(),
    },
  });
}));

/**
 * POST /api/database-utilities/clear/:table
 * Clear all data from a specific table (with confirmation)
 */
databaseUtilitiesRouter.post('/clear/:table', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table } = (req as any).params;
    const { confirm } = (req as any).body;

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
      const { force } = (req as any).body;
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
    const { confirm } = (req as any).body;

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

/**
 * Helper function to get backup directory
 */
function getBackupDir(): string {
  const backupDir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  return backupDir;
}

/**
 * Helper function to parse DATABASE_URL
 */
function parseDatabaseUrl() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const normalizedUrl = connectionString
    .replace(/^postgresql:\/\//, 'http://')
    .replace(/^postgres:\/\//, 'http://');
  const url = new URL(normalizedUrl);
  return {
    host: url.hostname,
    port: url.port || '5432',
    database: url.pathname.slice(1).split('?')[0],
    username: url.username || 'postgres',
    password: url.password || '',
  };
}

/**
 * GET /api/database-utilities/backup-status
 * Get status of backups for all tables and full database
 */
databaseUtilitiesRouter.get('/backup-status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const backupDir = getBackupDir();
    const tables = [
      'part', 'job', 'customer', 'user', 'quote', 'invoice', 'timeCard', 'email',
      'supplier', 'supplierPart', 'jobMaterial', 'purchaseOrder', 'supplierInvoice',
      'bankAccount', 'bankTransaction', 'complianceItem', 'apiKey', 'jobFile',
      'employeeLicense', 'jobAssignment', 'receipt', 'costSavings',
    ];

    const statusPromises = tables.map(async (table) => {
      const backupFile = path.join(backupDir, `backup_${table}_*.sql`);
      const backups = fs.readdirSync(backupDir)
        .filter(f => f.startsWith(`backup_${table}_`) && f.endsWith('.sql'))
        .map(f => ({
          name: f,
          path: path.join(backupDir, f),
          time: fs.statSync(path.join(backupDir, f)).mtime.getTime(),
        }))
        .sort((a, b) => b.time - a.time);

      const latestBackup = backups[0];
      const isCurrent = latestBackup && (Date.now() - latestBackup.time) < 24 * 60 * 60 * 1000; // 24 hours

      return {
        table,
        hasBackup: !!latestBackup,
        latestBackup: latestBackup ? {
          filename: latestBackup.name,
          timestamp: new Date(latestBackup.time).toISOString(),
          age: Date.now() - latestBackup.time,
        } : null,
        isCurrent,
        backupCount: backups.length,
      };
    });

    const tableStatuses = await Promise.all(statusPromises);

    // Check full database backups
    const fullBackups = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('backup_full_') && f.endsWith('.sql'))
      .map(f => ({
        name: f,
        path: path.join(backupDir, f),
        time: fs.statSync(path.join(backupDir, f)).mtime.getTime(),
        size: fs.statSync(path.join(backupDir, f)).size,
      }))
      .sort((a, b) => b.time - a.time);

    const latestFullBackup = fullBackups[0];
    const fullBackupIsCurrent = latestFullBackup && (Date.now() - latestFullBackup.time) < 24 * 60 * 60 * 1000;

    res.json({
      success: true,
      data: {
        tables: tableStatuses,
        fullDatabase: {
          hasBackup: !!latestFullBackup,
          latestBackup: latestFullBackup ? {
            filename: latestFullBackup.name,
            timestamp: new Date(latestFullBackup.time).toISOString(),
            size: latestFullBackup.size,
            age: Date.now() - latestFullBackup.time,
          } : null,
          isCurrent: fullBackupIsCurrent,
          backupCount: fullBackups.length,
        },
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error getting backup status:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message || 'Failed to get backup status',
      },
    });
  }
});

/**
 * POST /api/database-utilities/backup/:table
 * Backup a specific table
 */
databaseUtilitiesRouter.post('/backup/:table', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table } = (req as any).params;
    const validTables = [
      'part', 'job', 'customer', 'user', 'quote', 'invoice', 'timeCard', 'email',
      'supplier', 'supplierPart', 'jobMaterial', 'purchaseOrder', 'supplierInvoice',
      'bankAccount', 'bankTransaction', 'complianceItem', 'apiKey', 'jobFile',
      'employeeLicense', 'jobAssignment', 'receipt', 'costSavings',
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

    const dbConfig = parseDatabaseUrl();
    const backupDir = getBackupDir();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `backup_${table}_${timestamp}.sql`);

    // Set PGPASSWORD environment variable
    const env = { ...process.env, PGPASSWORD: dbConfig.password };

    const pgTable = PRISMA_TO_PG_TABLE[table];
    if (!pgTable) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_TABLE',
          message: `Invalid table name: ${table}`,
        },
      });
    }

    // Use pg_dump via execFile (no shell interpolation) to backup specific table
    const { stderr } = await execFileAsync(
      'pg_dump',
      [
        '-h', dbConfig.host,
        '-p', String(dbConfig.port),
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '-t', pgTable,
        '-F', 'c',
        '-f', backupFile,
      ],
      { env }
    );

    if (stderr && !stderr.includes('WARNING')) {
      console.error('Backup warnings:', stderr);
    }

    const stats = fs.statSync(backupFile);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    // Keep only last 5 backups per table
    const backups = fs.readdirSync(backupDir)
      .filter(f => f.startsWith(`backup_${table}_`) && f.endsWith('.sql'))
      .map(f => ({
        name: f,
        path: path.join(backupDir, f),
        time: fs.statSync(path.join(backupDir, f)).mtime.getTime(),
      }))
      .sort((a, b) => b.time - a.time);

    if (backups.length > 5) {
      const toDelete = backups.slice(5);
      for (const backup of toDelete) {
        fs.unlinkSync(backup.path);
      }
    }

    res.json({
      success: true,
      data: {
        table,
        backupFile: path.basename(backupFile),
        size: stats.size,
        sizeMB: parseFloat(fileSizeMB),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error(`Error backing up table ${(req as any).params.table}:`, error);
    res.status(500).json({
      success: false,
      error: {
        code: 'BACKUP_ERROR',
        message: error.message || 'Failed to backup table',
      },
    });
  }
});

/**
 * POST /api/database-utilities/restore/:table
 * Restore a specific table from backup
 */
databaseUtilitiesRouter.post('/restore/:table', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { table } = (req as any).params;
    const { backupFile, confirm } = (req as any).body;

    if (confirm !== true && confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Confirmation required. Set confirm=true in request body.',
        },
      });
    }

    if (!backupFile) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'BACKUP_FILE_REQUIRED',
          message: 'backupFile is required in request body.',
        },
      });
    }

    const validTables = [
      'part', 'job', 'customer', 'user', 'quote', 'invoice', 'timeCard', 'email',
      'supplier', 'supplierPart', 'jobMaterial', 'purchaseOrder', 'supplierInvoice',
      'bankAccount', 'bankTransaction', 'complianceItem', 'apiKey', 'jobFile',
      'employeeLicense', 'jobAssignment', 'receipt', 'costSavings',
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

    const backupDir = getBackupDir();
    let backupPath: string;
    try {
      backupPath = resolveSafeBackupPath(backupDir, backupFile);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_BACKUP_FILE',
          message: err.message || 'Invalid backup filename',
        },
      });
    }

    if (!fs.existsSync(backupPath)) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'BACKUP_NOT_FOUND',
          message: `Backup file not found: ${path.basename(backupPath)}`,
        },
      });
    }

    const pgTable = PRISMA_TO_PG_TABLE[table];
    const dbConfig = parseDatabaseUrl();
    const env = { ...process.env, PGPASSWORD: dbConfig.password };

    // First, truncate the table
    await (prisma as any)[table].deleteMany({});

    // Restore from backup using pg_restore via execFile (no shell interpolation)
    const { stderr } = await execFileAsync(
      'pg_restore',
      [
        '-h', dbConfig.host,
        '-p', String(dbConfig.port),
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '-t', pgTable,
        '--clean',
        '--if-exists',
        backupPath,
      ],
      { env }
    );

    if (stderr && !stderr.includes('WARNING') && !stderr.includes('NOTICE')) {
      console.error('Restore warnings:', stderr);
    }

    res.json({
      success: true,
      data: {
        table,
        backupFile,
        message: `Table ${table} has been restored from backup`,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error(`Error restoring table ${(req as any).params.table}:`, error);
    res.status(500).json({
      success: false,
      error: {
        code: 'RESTORE_ERROR',
        message: error.message || 'Failed to restore table',
      },
    });
  }
});

/**
 * POST /api/database-utilities/backup-full
 * Backup entire database
 */
databaseUtilitiesRouter.post('/backup-full', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { confirm } = (req as any).body;

    if (confirm !== true && confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Confirmation required. Set confirm=true in request body.',
        },
      });
    }

    const dbConfig = parseDatabaseUrl();
    const backupDir = getBackupDir();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `backup_full_${timestamp}.sql`);

    const env = { ...process.env, PGPASSWORD: dbConfig.password };

    // Backup entire database via execFile (no shell interpolation)
    const { stderr } = await execFileAsync(
      'pg_dump',
      [
        '-h', dbConfig.host,
        '-p', String(dbConfig.port),
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '-F', 'c',
        '-f', backupFile,
      ],
      { env }
    );

    if (stderr && !stderr.includes('WARNING')) {
      console.error('Backup warnings:', stderr);
    }

    const stats = fs.statSync(backupFile);
    const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    // Keep only last 10 full backups
    const backups = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('backup_full_') && f.endsWith('.sql'))
      .map(f => ({
        name: f,
        path: path.join(backupDir, f),
        time: fs.statSync(path.join(backupDir, f)).mtime.getTime(),
      }))
      .sort((a, b) => b.time - a.time);

    if (backups.length > 10) {
      const toDelete = backups.slice(10);
      for (const backup of toDelete) {
        fs.unlinkSync(backup.path);
      }
    }

    res.json({
      success: true,
      data: {
        backupFile: path.basename(backupFile),
        size: stats.size,
        sizeMB: parseFloat(fileSizeMB),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error backing up full database:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'BACKUP_ERROR',
        message: error.message || 'Failed to backup database',
      },
    });
  }
});

/**
 * POST /api/database-utilities/restore-full
 * Restore entire database from backup
 */
databaseUtilitiesRouter.post('/restore-full', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { backupFile, confirm, force } = (req as any).body;

    if (confirm !== true && confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Confirmation required. Set confirm=true in request body.',
        },
      });
    }

    if (force !== true && force !== 'true') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'FORCE_REQUIRED',
          message: 'Full database restore requires force=true. This will replace all data.',
        },
      });
    }

    if (!backupFile) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'BACKUP_FILE_REQUIRED',
          message: 'backupFile is required in request body.',
        },
      });
    }

    const backupDir = getBackupDir();
    let backupPath: string;
    try {
      backupPath = resolveSafeBackupPath(backupDir, backupFile);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_BACKUP_FILE',
          message: err.message || 'Invalid backup filename',
        },
      });
    }

    if (!fs.existsSync(backupPath)) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'BACKUP_NOT_FOUND',
          message: `Backup file not found: ${path.basename(backupPath)}`,
        },
      });
    }

    const dbConfig = parseDatabaseUrl();
    const env = { ...process.env, PGPASSWORD: dbConfig.password };

    // Restore entire database via execFile (no shell interpolation)
    const { stderr } = await execFileAsync(
      'pg_restore',
      [
        '-h', dbConfig.host,
        '-p', String(dbConfig.port),
        '-U', dbConfig.username,
        '-d', dbConfig.database,
        '--clean',
        '--if-exists',
        backupPath,
      ],
      { env }
    );

    if (stderr && !stderr.includes('WARNING') && !stderr.includes('NOTICE')) {
      console.error('Restore warnings:', stderr);
    }

    res.json({
      success: true,
      data: {
        backupFile: path.basename(backupPath),
        message: 'Database has been restored from backup',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error('Error restoring full database:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'RESTORE_ERROR',
        message: error.message || 'Failed to restore database',
      },
    });
  }
});

/**
 * POST /api/database-utilities/sync-schema
 * Sync the database schema with Prisma schema (admin only)
 * WARNING: This will modify the database structure
 */
databaseUtilitiesRouter.post('/sync-schema', asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  routeLogger.warn('Database schema sync requested', { userId: req.user?.id });
  
  try {
    const backendPath = process.cwd();
    
    // Generate Prisma Client first
    routeLogger.info('Generating Prisma Client...');
    await execAsync('npx prisma generate', { 
      cwd: backendPath,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });
    
    // Push schema to database (without destructive --accept-data-loss)
    routeLogger.info('Pushing schema to database...');
    const { stdout, stderr } = await execAsync('npx prisma db push', { 
      cwd: backendPath,
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
    });
    
    routeLogger.info('Database schema synced successfully');
    res.json({
      success: true,
      message: 'Database schema synced successfully',
      output: stdout,
      warnings: stderr,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    routeLogger.error('Failed to sync database schema', error instanceof Error ? error : new Error(errorMessage));
    res.status(500).json({
      success: false,
      error: 'Failed to sync database schema',
      message: errorMessage,
    });
  }
}));

