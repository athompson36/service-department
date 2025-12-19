/**
 * Multi-Tenancy API Routes
 * Handles tenant management, configuration, and billing
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth, requireAdmin } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { param, body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getTenant,
  createTenant,
  updateTenant,
  getTenantConfiguration,
  updateTenantConfiguration,
  hasFeature,
  checkLimit,
  getTenantBilling,
  updateTenantBilling,
  getTenantUsage,
  getAllTenants,
} from '../services/multiTenancyService';
import { multiTenancyMiddleware } from '../middleware/multiTenancy';

const tenancyRouter = Router();
const routeLogger = logger.withContext('MultiTenancyRoutes');

// Apply authentication to all routes
tenancyRouter.use(requireAuth);

/**
 * GET /api/tenants
 * Get all tenants (admin only)
 */
tenancyRouter.get(
  '/tenants',
  requireAdmin,
  [
    query('status').optional().isIn(['active', 'suspended', 'trial', 'cancelled']),
    query('plan').optional().isString(),
    query('limit').optional().isInt({ min: 1, max: 500 }),
    query('offset').optional().isInt({ min: 0 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { status, plan, limit, offset } = req.query;

    const tenants = await getAllTenants({
      status: status as any,
      plan: plan as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      offset: offset ? parseInt(offset as string, 10) : undefined,
    });

    return res.json({
      data: tenants,
      meta: {
        count: tenants.length,
      },
    });
  })
);

/**
 * GET /api/tenants/:id
 * Get tenant by ID
 */
tenancyRouter.get(
  '/tenants/:id',
  [
    param('id').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    // Check if user has access to this tenant
    const userTenantId = (req as any).user?.tenantId;
    if (userTenantId && userTenantId !== id && (req as any).user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this tenant',
        },
      });
    }

    const tenant = await getTenant(id);

    if (!tenant) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Tenant not found',
        },
      });
    }

    return res.json({
      data: tenant,
    });
  })
);

/**
 * POST /api/tenants
 * Create tenant (admin only)
 */
tenancyRouter.post(
  '/tenants',
  requireAdmin,
  [
    body('name').isString().notEmpty(),
    body('subdomain').optional().isString(),
    body('domain').optional().isString(),
    body('plan').optional().isString(),
    body('configuration').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { name, subdomain, domain, plan, configuration } = req.body;

    const tenant = await createTenant({
      name,
      subdomain,
      domain,
      plan,
      configuration,
    });

    routeLogger.info('Tenant created', {
      userId: req.user?.id,
      tenantId: tenant.id,
    });

    return res.status(201).json({
      data: tenant,
      message: 'Tenant created',
    });
  })
);

/**
 * PATCH /api/tenants/:id
 * Update tenant
 */
tenancyRouter.patch(
  '/tenants/:id',
  requireAdmin,
  [
    param('id').isString().notEmpty(),
    body('name').optional().isString(),
    body('subdomain').optional().isString(),
    body('domain').optional().isString(),
    body('status').optional().isIn(['active', 'suspended', 'trial', 'cancelled']),
    body('plan').optional().isString(),
    body('configuration').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { name, subdomain, domain, status, plan, configuration } = req.body;

    const tenant = await updateTenant(id, {
      name,
      subdomain,
      domain,
      status,
      plan,
      configuration,
    });

    routeLogger.info('Tenant updated', {
      userId: req.user?.id,
      tenantId: id,
    });

    return res.json({
      data: tenant,
      message: 'Tenant updated',
    });
  })
);

/**
 * GET /api/tenants/:id/configuration
 * Get tenant configuration
 */
tenancyRouter.get(
  '/tenants/:id/configuration',
  [
    param('id').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    // Check access
    const userTenantId = (req as any).user?.tenantId;
    if (userTenantId && userTenantId !== id && (req as any).user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this tenant configuration',
        },
      });
    }

    const configuration = await getTenantConfiguration(id);

    return res.json({
      data: configuration,
    });
  })
);

/**
 * PATCH /api/tenants/:id/configuration
 * Update tenant configuration
 */
tenancyRouter.patch(
  '/tenants/:id/configuration',
  requireAdmin,
  [
    param('id').isString().notEmpty(),
    body('features').optional().isObject(),
    body('limits').optional().isObject(),
    body('settings').optional().isObject(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { features, limits, settings } = req.body;

    const configuration = await updateTenantConfiguration(id, {
      features,
      limits,
      settings,
    });

    routeLogger.info('Tenant configuration updated', {
      userId: req.user?.id,
      tenantId: id,
    });

    return res.json({
      data: configuration,
      message: 'Tenant configuration updated',
    });
  })
);

/**
 * GET /api/tenants/:id/billing
 * Get tenant billing information
 */
tenancyRouter.get(
  '/tenants/:id/billing',
  [
    param('id').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    // Check access
    const userTenantId = (req as any).user?.tenantId;
    if (userTenantId && userTenantId !== id && (req as any).user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this tenant billing',
        },
      });
    }

    const billing = await getTenantBilling(id);

    if (!billing) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Billing information not found',
        },
      });
    }

    return res.json({
      data: billing,
    });
  })
);

/**
 * GET /api/tenants/:id/usage
 * Get tenant usage statistics
 */
tenancyRouter.get(
  '/tenants/:id/usage',
  [
    param('id').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    // Check access
    const userTenantId = (req as any).tenantId || (req as any).user?.tenantId;
    if (userTenantId && userTenantId !== id && (req as any).user?.role !== 'admin') {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this tenant usage',
        },
      });
    }

    const usage = await getTenantUsage(id);

    return res.json({
      data: usage,
    });
  })
);

/**
 * GET /api/tenants/:id/features/:feature
 * Check if tenant has feature
 */
tenancyRouter.get(
  '/tenants/:id/features/:feature',
  [
    param('id').isString().notEmpty(),
    param('feature').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id, feature } = req.params;

    const hasAccess = await hasFeature(id, feature);

    return res.json({
      data: {
        tenantId: id,
        feature,
        enabled: hasAccess,
      },
    });
  })
);

/**
 * GET /api/tenants/:id/limits/:limitType
 * Check tenant limit
 */
tenancyRouter.get(
  '/tenants/:id/limits/:limitType',
  [
    param('id').isString().notEmpty(),
    param('limitType').isString().notEmpty(),
    query('currentValue').optional().isFloat({ min: 0 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { id, limitType } = req.params;
    const currentValue = req.query.currentValue
      ? parseFloat(req.query.currentValue as string)
      : 0;

    const limitCheck = await checkLimit(id, limitType as any, currentValue);

    return res.json({
      data: limitCheck,
    });
  })
);

export default tenancyRouter;

