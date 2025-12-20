/**
 * API Versioning Routes
 * Provides endpoints for API version information, migration guides, and deprecation status
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, optionalAuthenticateApiKey } from '../middleware/auth';
import { param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getAPIVersion,
  getAllAPIVersions,
  getCurrentAPIVersion,
  getMigrationGuide,
  getDeprecationWarning,
  getSupportedVersions,
  getVersioningInfo,
} from '../services/apiVersioningService';
import { extractAPIVersion } from '../middleware/apiVersioning';

const versioningRouter = Router();
const routeLogger = logger.withContext('APIVersioningRoutes');

// Apply optional authentication
versioningRouter.use(optionalAuthenticateApiKey);

/**
 * GET /api/versions
 * Get all API versions
 */
versioningRouter.get(
  '/versions',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const versions = getAllAPIVersions();

    return res.json({
      data: versions,
      meta: {
        count: versions.length,
        current: getCurrentAPIVersion()?.version,
      },
    });
  })
);

/**
 * GET /api/versions/current
 * Get current API version
 */
versioningRouter.get(
  '/versions/current',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const current = getCurrentAPIVersion();

    if (!current) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'No current API version found',
        },
      });
    }

    return res.json({
      data: current,
    });
  })
);

/**
 * GET /api/versions/:version
 * Get specific API version information
 */
versioningRouter.get(
  '/versions/:version',
  [param('version').isString().matches(/^v\d+$/)],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { version } = (req as any).params;

    const apiVersion = getAPIVersion(version);

    if (!apiVersion) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `API version ${version} not found`,
          supportedVersions: getSupportedVersions(),
        },
      });
    }

    const versionInfo = getVersioningInfo(version);

    return res.json({
      data: {
        ...apiVersion,
        ...versionInfo,
      },
    });
  })
);

/**
 * GET /api/versions/:version/migration
 * Get migration guide from one version to another
 */
versioningRouter.get(
  '/versions/:fromVersion/migration/:toVersion',
  [
    param('fromVersion').isString().matches(/^v\d+$/),
    param('toVersion').isString().matches(/^v\d+$/),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { fromVersion, toVersion } = (req as any).params;
    if (!fromVersion || !toVersion) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'fromVersion and toVersion are required',
        },
      });
    }

    const guide = getMigrationGuide(fromVersion, toVersion);

    if (!guide) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: `Migration guide from ${fromVersion} to ${toVersion} not found`,
        },
      });
    }

    return res.json({
      data: {
        fromVersion,
        toVersion,
        guide,
      },
    });
  })
);

/**
 * GET /api/versions/supported
 * Get list of supported API versions
 */
versioningRouter.get(
  '/versions/supported',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const versions = getSupportedVersions();
    const current = getCurrentAPIVersion();

    return res.json({
      data: {
        versions,
        current: current?.version,
        recommended: current?.version,
      },
    });
  })
);

/**
 * GET /api/version-info
 * Get version information for current request
 */
versioningRouter.get(
  '/version-info',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const version = extractAPIVersion(req);
    if (!version) {
      return res.status(400).json({
        error: {
          code: 'INVALID_API_VERSION',
          message: 'API version is required',
        },
      });
    }
    const versionInfo = getVersioningInfo(version);

    // Check for deprecation warning for current endpoint
    const warning = getDeprecationWarning(version, (req as any).path, (req as any).method);

    return res.json({
      data: {
        ...versionInfo,
        deprecationWarning: warning || null,
      },
    });
  })
);

/**
 * GET /api/deprecation-warnings
 * Get all deprecation warnings
 */
versioningRouter.get(
  '/deprecation-warnings',
  [
    query('version').optional().isString().matches(/^v\d+$/),
    query('endpoint').optional().isString(),
  ],
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { version, endpoint } = (req as any).query;
    const path = (req as any).path;

    // Note: This would query from database in full implementation
    // For now, return empty array as placeholder
    const warnings: any[] = [];

    let filteredWarnings = warnings;

    if (version) {
      filteredWarnings = filteredWarnings.filter(w => w.version === version);
    }

    if (endpoint) {
      filteredWarnings = filteredWarnings.filter(w => w.endpoint.includes(endpoint as string));
    }

    return res.json({
      data: filteredWarnings,
      meta: {
        count: filteredWarnings.length,
      },
    });
  })
);

export default versioningRouter;

