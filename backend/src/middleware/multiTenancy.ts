/**
 * Multi-Tenancy Middleware
 * Handles tenant detection, isolation, and access control
 * 
 * Note: Full implementation requires database schema changes to add tenant_id
 * to all relevant tables. This middleware provides the foundation.
 */

import { Request, Response, NextFunction } from 'express';
import {
  getTenant,
  getTenantBySubdomain,
  getTenantByDomain,
  hasFeature,
  checkLimit,
} from '../services/multiTenancyService';
import { logger } from '../utils/logger';

const tenancyLogger = logger.withContext('MultiTenancyMiddleware');

/**
 * Extract tenant ID from request
 * Supports multiple methods:
 * 1. Subdomain (e.g., tenant1.example.com)
 * 2. Domain (e.g., tenant1.com)
 * 3. Header (X-Tenant-ID)
 * 4. Query parameter (tenant_id)
 * 5. Path parameter (/:tenantId/...)
 */
export async function extractTenantId(req: Request): Promise<string | null> {
  // Method 1: Subdomain
  const host = req.get('host') || '';
  const subdomainMatch = host.match(/^([^.]+)\./);
  if (subdomainMatch) {
    const subdomain = subdomainMatch[1];
    const tenant = await getTenantBySubdomain(subdomain);
    if (tenant) {
      return tenant.id;
    }
  }

  // Method 2: Domain
  const tenant = await getTenantByDomain(host);
  if (tenant) {
    return tenant.id;
  }

  // Method 3: Header
  const headerTenantId = req.headers['x-tenant-id'];
  if (headerTenantId && typeof headerTenantId === 'string') {
    return headerTenantId;
  }

  // Method 4: Query parameter
  const queryTenantId = req.query.tenant_id;
  if (queryTenantId && typeof queryTenantId === 'string') {
    return queryTenantId;
  }

  // Method 5: Path parameter
  const pathTenantId = req.params.tenantId;
  if (pathTenantId) {
    return pathTenantId;
  }

  // Method 6: User's tenant (if authenticated)
  if ((req as any).user?.tenantId) {
    return (req as any).user.tenantId;
  }

  return null;
}

/**
 * Multi-tenancy middleware
 * Detects tenant and adds to request context
 */
export async function multiTenancyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = await extractTenantId(req);

    if (!tenantId) {
      // In single-tenant mode, continue without tenant
      // In multi-tenant mode, this would be an error
      if (process.env.MULTI_TENANT_ENABLED === 'true') {
        res.status(400).json({
          error: {
            code: 'TENANT_REQUIRED',
            message: 'Tenant ID is required. Provide via subdomain, domain, header, query, or path parameter.',
          },
        });
        return;
      }

      // Single-tenant mode - continue
      next();
      return;
    }

    // Get tenant
    const tenant = await getTenant(tenantId);
    if (!tenant) {
      res.status(404).json({
        error: {
          code: 'TENANT_NOT_FOUND',
          message: `Tenant ${tenantId} not found`,
        },
      });
      return;
    }

    // Check tenant status
    if (tenant.status === 'suspended' || tenant.status === 'cancelled') {
      res.status(403).json({
        error: {
          code: 'TENANT_SUSPENDED',
          message: `Tenant ${tenantId} is ${tenant.status}`,
        },
      });
      return;
    }

    // Add tenant to request
    (req as any).tenant = tenant;
    (req as any).tenantId = tenantId;

    // Add tenant headers to response
    res.setHeader('X-Tenant-ID', tenantId);
    res.setHeader('X-Tenant-Name', tenant.name);
    res.setHeader('X-Tenant-Status', tenant.status);
    res.setHeader('X-Tenant-Plan', tenant.plan);

    tenancyLogger.debug('Tenant detected', {
      tenantId,
      name: tenant.name,
      status: tenant.status,
    });

    next();
  } catch (error: any) {
    tenancyLogger.error('Error in multi-tenancy middleware', error);
    res.status(500).json({
      error: {
        code: 'TENANT_ERROR',
        message: 'Error processing tenant request',
      },
    });
  }
}

/**
 * Require specific feature for tenant
 */
export function requireFeature(feature: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const tenantId = (req as any).tenantId;

    if (!tenantId) {
      res.status(400).json({
        error: {
          code: 'TENANT_REQUIRED',
          message: 'Tenant ID is required',
        },
      });
      return;
    }

    const hasAccess = await hasFeature(tenantId, feature);
    if (!hasAccess) {
      res.status(403).json({
        error: {
          code: 'FEATURE_NOT_AVAILABLE',
          message: `Feature ${feature} is not available for this tenant`,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Check tenant limit
 */
export function checkTenantLimit(limitType: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const tenantId = (req as any).tenantId;

    if (!tenantId) {
      res.status(400).json({
        error: {
          code: 'TENANT_REQUIRED',
          message: 'Tenant ID is required',
        },
      });
      return;
    }

    // Note: This would get current usage from database
    // For now, just continue
    const currentUsage = 0; // Placeholder
    const limitCheck = await checkLimit(tenantId, limitType as any, currentUsage);

    if (!limitCheck.withinLimit) {
      res.status(403).json({
        error: {
          code: 'LIMIT_EXCEEDED',
          message: `Tenant limit exceeded for ${limitType}`,
          limit: limitCheck.limit,
          current: currentUsage,
        },
      });
      return;
    }

    // Add limit info to request
    (req as any).tenantLimit = limitCheck;

    next();
  };
}

/**
 * Isolate queries by tenant
 * This would be used in Prisma queries to filter by tenant_id
 */
export function isolateByTenant(tenantId: string) {
  return {
    tenantId,
  };
}

/**
 * Get tenant-scoped where clause
 */
export function getTenantWhere(tenantId: string, additionalWhere?: any) {
  return {
    ...additionalWhere,
    tenantId,
  };
}

