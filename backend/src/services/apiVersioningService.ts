/**
 * API Versioning Service
 * Handles API version management, deprecation, and migration guides
 */

import { logger } from '../utils/logger';

const versioningLogger = logger.withContext('APIVersioningService');

export interface APIVersion {
  version: string; // e.g., 'v1', 'v2'
  status: 'current' | 'deprecated' | 'sunset' | 'retired';
  releasedAt: Date;
  deprecatedAt?: Date;
  sunsetAt?: Date;
  retiredAt?: Date;
  migrationGuide?: string;
  breakingChanges?: string[];
  newFeatures?: string[];
}

export interface DeprecationWarning {
  version: string;
  endpoint: string;
  method: string;
  deprecatedAt: Date;
  sunsetAt?: Date;
  alternative?: string;
  migrationGuide?: string;
}

/**
 * Current API versions configuration
 */
const API_VERSIONS: Record<string, APIVersion> = {
  v1: {
    version: 'v1',
    status: 'current',
    releasedAt: new Date('2024-01-01'),
    newFeatures: [
      'RESTful API endpoints',
      'Authentication with API keys',
      'Comprehensive CRUD operations',
      'Webhook support',
      'Real-time notifications',
    ],
  },
};

/**
 * Deprecation warnings for endpoints
 */
const DEPRECATION_WARNINGS: DeprecationWarning[] = [
  // Add deprecation warnings here as endpoints are deprecated
  // Example:
  // {
  //   version: 'v1',
  //   endpoint: '/api/v1/old-endpoint',
  //   method: 'GET',
  //   deprecatedAt: new Date('2024-06-01'),
  //   sunsetAt: new Date('2024-12-01'),
  //   alternative: '/api/v1/new-endpoint',
  //   migrationGuide: 'https://docs.example.com/migration/v1-to-v2',
  // },
];

/**
 * Get API version information
 */
export function getAPIVersion(version: string): APIVersion | null {
  return API_VERSIONS[version] || null;
}

/**
 * Get all API versions
 */
export function getAllAPIVersions(): APIVersion[] {
  return Object.values(API_VERSIONS).sort((a, b) => 
    b.releasedAt.getTime() - a.releasedAt.getTime()
  );
}

/**
 * Get current API version
 */
export function getCurrentAPIVersion(): APIVersion | null {
  const current = Object.values(API_VERSIONS).find(v => v.status === 'current');
  return current || null;
}

/**
 * Check if version is deprecated
 */
export function isVersionDeprecated(version: string): boolean {
  const apiVersion = getAPIVersion(version);
  return apiVersion?.status === 'deprecated' || apiVersion?.status === 'sunset' || false;
}

/**
 * Get deprecation warning for endpoint
 */
export function getDeprecationWarning(
  version: string,
  endpoint: string,
  method: string
): DeprecationWarning | null {
  const warning = DEPRECATION_WARNINGS.find(
    w => w.version === version && 
         w.endpoint === endpoint && 
         w.method.toUpperCase() === method.toUpperCase()
  );
  return warning || null;
}

/**
 * Deprecate an endpoint
 */
export function deprecateEndpoint(
  version: string,
  endpoint: string,
  method: string,
  options: {
    sunsetAt?: Date;
    alternative?: string;
    migrationGuide?: string;
  }
): void {
  const warning: DeprecationWarning = {
    version,
    endpoint,
    method: method.toUpperCase(),
    deprecatedAt: new Date(),
    sunsetAt: options.sunsetAt,
    alternative: options.alternative,
    migrationGuide: options.migrationGuide,
  };

  DEPRECATION_WARNINGS.push(warning);

  versioningLogger.info('Endpoint deprecated', {
    version,
    endpoint,
    method,
    sunsetAt: options.sunsetAt,
  });
}

/**
 * Get migration guide for version
 */
export function getMigrationGuide(fromVersion: string, toVersion: string): string | null {
  const from = getAPIVersion(fromVersion);
  const to = getAPIVersion(toVersion);

  if (!from || !to) {
    return null;
  }

  // Return migration guide if available
  if (to.migrationGuide) {
    return to.migrationGuide;
  }

  // Generate basic migration guide
  const breakingChanges = to.breakingChanges || [];
  const newFeatures = to.newFeatures || [];

  let guide = `# Migration Guide: ${fromVersion} to ${toVersion}\n\n`;

  if (breakingChanges.length > 0) {
    guide += `## Breaking Changes\n\n`;
    breakingChanges.forEach(change => {
      guide += `- ${change}\n`;
    });
    guide += `\n`;
  }

  if (newFeatures.length > 0) {
    guide += `## New Features\n\n`;
    newFeatures.forEach(feature => {
      guide += `- ${feature}\n`;
    });
    guide += `\n`;
  }

  guide += `## Migration Steps\n\n`;
  guide += `1. Review breaking changes above\n`;
  guide += `2. Update API endpoints to use ${toVersion}\n`;
  guide += `3. Update request/response formats if changed\n`;
  guide += `4. Test thoroughly before deploying\n`;
  guide += `5. Monitor for deprecation warnings\n\n`;

  return guide;
}

/**
 * Generate deprecation header value
 */
export function generateDeprecationHeader(warning: DeprecationWarning): string {
  const parts: string[] = [];

  if (warning.sunsetAt) {
    parts.push(`sunset="${warning.sunsetAt.toISOString()}"`);
  }

  if (warning.alternative) {
    parts.push(`link="${warning.alternative}"`);
  }

  return parts.join('; ');
}

/**
 * Get API versioning information for response
 */
export function getVersioningInfo(version: string): {
  version: string;
  status: string;
  current: boolean;
  deprecated: boolean;
  sunsetDate?: string;
  migrationGuide?: string;
} {
  const apiVersion = getAPIVersion(version);
  
  if (!apiVersion) {
    return {
      version,
      status: 'unknown',
      current: false,
      deprecated: false,
    };
  }

  return {
    version: apiVersion.version,
    status: apiVersion.status,
    current: apiVersion.status === 'current',
    deprecated: apiVersion.status === 'deprecated' || apiVersion.status === 'sunset',
    sunsetDate: apiVersion.sunsetAt?.toISOString(),
    migrationGuide: apiVersion.migrationGuide,
  };
}

/**
 * Validate API version
 */
export function validateAPIVersion(version: string): boolean {
  return version in API_VERSIONS;
}

/**
 * Get supported API versions
 */
export function getSupportedVersions(): string[] {
  return Object.values(API_VERSIONS)
    .filter(v => v.status === 'current' || v.status === 'deprecated')
    .map(v => v.version)
    .sort();
}

