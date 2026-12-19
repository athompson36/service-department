/**
 * System Configuration Routes
 * API endpoints for managing system configuration
 */

import { Router, Response } from 'express';
import { authenticateApiKey } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorization';
import { asyncHandler, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

const configRouter = Router();
const routeLogger = logger.withContext('SystemConfigRoutes');

// All routes require authentication and admin access
configRouter.use(authenticateApiKey);
configRouter.use(requireAdmin);

// In-memory config store (in production, use database or Redis)
const configStore = new Map<string, any>();

// Explicit allowlist of non-sensitive environment keys readable via API
const SAFE_ENV_KEYS = new Set([
  'APP_NAME',
  'APP_VERSION',
  'NODE_ENV',
  'TZ',
  'MAX_FILE_SIZE',
  'MAX_REQUEST_SIZE',
  'RATE_LIMIT_WINDOW',
  'RATE_LIMIT_MAX',
  'UPLOADS_DIR',
  'DATABASE_POOL_SIZE',
]);

/**
 * GET /api/system-config
 * Get all system configuration
 */
configRouter.get('/', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Getting system configuration');

  const config: Record<string, any> = {};

  // System settings
  config.system = {
    name: process.env.APP_NAME || 'Service Department',
    version: process.env.APP_VERSION || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timezone: process.env.TZ || 'UTC',
  };

  // Feature flags
  config.features = {
    aiEnabled: !!process.env.OPENAI_API_KEY,
    emailEnabled: !!process.env.SENDGRID_API_KEY,
    smsEnabled: !!process.env.TWILIO_ACCOUNT_SID,
    quickbooksEnabled: !!process.env.QUICKBOOKS_CLIENT_ID,
    plaidEnabled: !!process.env.PLAID_CLIENT_ID,
    redisEnabled: !!process.env.REDIS_URL,
  };

  // Limits and thresholds
  config.limits = {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800'), // 50MB
    maxRequestSize: parseInt(process.env.MAX_REQUEST_SIZE || '10485760'), // 10MB
    rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'), // 1 minute
    rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  };

  // Custom config from store
  config.custom = Object.fromEntries(configStore);

  res.json({
    success: true,
    data: config,
  });
}));

/**
 * GET /api/system-config/:key
 * Get specific configuration value
 */
configRouter.get('/:key', asyncHandler(async (req, res: Response) => {
  const { key } = req.params;

  routeLogger.debug('Getting configuration value', { key });

  // Only allow reading explicitly allowlisted non-sensitive environment variables
  const upperKey = key.toUpperCase();
  if (SAFE_ENV_KEYS.has(upperKey)) {
    const envValue = process.env[upperKey];
    if (envValue !== undefined) {
      return res.json({
        success: true,
        data: {
          key,
          value: envValue,
          source: 'environment',
        },
      });
    }
  }

  // Check custom config store
  if (configStore.has(key)) {
    return res.json({
      success: true,
      data: {
        key,
        value: configStore.get(key),
        source: 'custom',
      },
    });
  }

  throw new ValidationError(`Configuration key '${key}' not found`);
}));

/**
 * POST /api/system-config/:key
 * Set configuration value (custom config only, not environment variables)
 */
configRouter.post('/:key', asyncHandler(async (req, res: Response) => {
  const { key } = req.params;
  const { value } = req.body;

  if (value === undefined) {
    throw new ValidationError('value is required');
  }

  routeLogger.debug('Setting configuration value', { key });

  // Don't allow setting environment variables
  if (process.env[key.toUpperCase()]) {
    throw new ValidationError(`Cannot override environment variable '${key}'`);
  }

  configStore.set(key, value);

  routeLogger.info('Configuration value set', { key });

  res.json({
    success: true,
    data: {
      key,
      value,
      source: 'custom',
    },
  });
}));

/**
 * DELETE /api/system-config/:key
 * Delete custom configuration value
 */
configRouter.delete('/:key', asyncHandler(async (req, res: Response) => {
  const { key } = req.params;

  routeLogger.debug('Deleting configuration value', { key });

  if (!configStore.has(key)) {
    throw new ValidationError(`Configuration key '${key}' not found`);
  }

  configStore.delete(key);

  routeLogger.info('Configuration value deleted', { key });

  res.json({
    success: true,
    message: `Configuration key '${key}' deleted`,
  });
}));

/**
 * GET /api/system-config/health
 * Get system health configuration
 */
configRouter.get('/health/status', asyncHandler(async (req, res: Response) => {
  routeLogger.debug('Getting system health status');

  const health = {
    database: {
      connected: true, // Would check actual connection
      poolSize: parseInt(process.env.DATABASE_POOL_SIZE || '20'),
    },
    cache: {
      enabled: !!process.env.REDIS_URL,
      type: process.env.REDIS_URL ? 'redis' : 'memory',
    },
    services: {
      email: !!process.env.SENDGRID_API_KEY,
      sms: !!process.env.TWILIO_ACCOUNT_SID,
      ai: !!process.env.OPENAI_API_KEY,
    },
    storage: {
      uploadsDir: process.env.UPLOADS_DIR || 'uploads',
      exists: fs.existsSync(process.env.UPLOADS_DIR || 'uploads'),
    },
  };

  res.json({
    success: true,
    data: health,
  });
}));

export default configRouter;

