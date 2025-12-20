/**
 * API Versioning Middleware
 * Handles API version detection, deprecation warnings, and version headers
 */

import { Request, Response, NextFunction } from 'express';
import {
  getAPIVersion,
  getDeprecationWarning,
  generateDeprecationHeader,
  getVersioningInfo,
  validateAPIVersion,
  getCurrentAPIVersion,
  getSupportedVersions,
} from '../services/apiVersioningService';
import { logger } from '../utils/logger';

const versioningLogger = logger.withContext('APIVersioningMiddleware');

/**
 * Extract API version from request
 */
export function extractAPIVersion(req: Request): string | null {
  // Check URL path for version (e.g., /api/v1/...)
  const pathMatch = req.path.match(/^\/api\/(v\d+)\//);
  if (pathMatch) {
    return pathMatch[1];
  }

  // Check Accept header (e.g., application/vnd.api+json;version=1)
  const acceptHeader = req.headers.accept;
  if (acceptHeader) {
    const versionMatch = acceptHeader.match(/version[=:](\d+)/i);
    if (versionMatch) {
      return `v${versionMatch[1]}`;
    }
  }

  // Check custom header (e.g., X-API-Version: v1)
  const customHeader = req.headers['x-api-version'];
  if (customHeader && typeof customHeader === 'string') {
    return customHeader;
  }

  // Default to v1 if no version specified
  return 'v1';
}

/**
 * API versioning middleware
 * Adds version information to request and response headers
 */
export function apiVersioningMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const version = extractAPIVersion(req);

  // Handle null version (shouldn't happen, but TypeScript safety)
  if (!version) {
    res.status(400).json({
      error: {
        code: 'INVALID_API_VERSION',
        message: 'API version is required',
        supportedVersions: getSupportedVersions(),
      },
    });
    return;
  }

  // Validate version
  if (!validateAPIVersion(version)) {
    res.status(400).json({
      error: {
        code: 'INVALID_API_VERSION',
        message: `Invalid API version: ${version}. Supported versions: ${getSupportedVersions().join(', ')}`,
        supportedVersions: getSupportedVersions(),
      },
    });
    return;
  }

  // Add version to request
  (req as any).apiVersion = version;

  // Get version info
  const versionInfo = getVersioningInfo(version);

  // Add version headers to response
  res.setHeader('X-API-Version', version);
  res.setHeader('X-API-Status', versionInfo.status);

  // Check for deprecation
  if (versionInfo.deprecated) {
    const warning = getDeprecationWarning(version, req.path, req.method);
    
    if (warning) {
      const deprecationHeader = generateDeprecationHeader(warning);
      res.setHeader('Deprecation', 'true');
      res.setHeader('Sunset', deprecationHeader);

      versioningLogger.warn('Deprecated endpoint accessed', {
        version,
        endpoint: req.path,
        method: req.method,
        ip: req.ip,
      });
    } else {
      res.setHeader('Deprecation', 'true');
      if (versionInfo.sunsetDate) {
        res.setHeader('Sunset', versionInfo.sunsetDate);
      }
    }
  }

  // Add link to current version if using deprecated version
  if (versionInfo.deprecated) {
    const current = getCurrentAPIVersion();
    if (current) {
      const currentPath = req.path.replace(`/api/${version}`, `/api/${current.version}`);
      res.setHeader('Link', `<${currentPath}>; rel="latest"`);
    }
  }

  next();
}

/**
 * Require specific API version
 */
export function requireAPIVersion(requiredVersion: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const version = extractAPIVersion(req);

    if (!version || version !== requiredVersion) {
      res.status(400).json({
        error: {
          code: 'VERSION_MISMATCH',
          message: `This endpoint requires API version ${requiredVersion}, but ${version || 'none'} was provided`,
          requiredVersion,
          providedVersion: version || null,
        },
      });
      return;
    }

    next();
  };
}

/**
 * Warn if using deprecated version (but allow it)
 */
export function warnIfDeprecated(req: Request, res: Response, next: NextFunction): void {
  const version = extractAPIVersion(req);
  
  if (!version) {
    next();
    return;
  }
  
  const versionInfo = getVersioningInfo(version);

  if (versionInfo.deprecated) {
    versioningLogger.warn('Deprecated API version used', {
      version,
      endpoint: req.path,
      method: req.method,
      ip: req.ip,
    });
  }

  next();
}

