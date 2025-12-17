/**
 * Route Enumerator Service
 * Enumerates all registered Express routes
 */

import { Express, Router } from 'express';

export interface RouteInfo {
  method: string;
  path: string;
  fullPath: string;
}

/**
 * Recursively extract routes from Express router
 */
function extractRoutes(router: any, basePath: string = '', routes: RouteInfo[] = []): RouteInfo[] {
  if (!router || !router.stack) {
    return routes;
  }

  router.stack.forEach((layer: any) => {
    if (layer.route) {
      // Direct route
      const methods = Object.keys(layer.route.methods);
      methods.forEach((method: string) => {
        routes.push({
          method: method.toUpperCase(),
          path: layer.route.path,
          fullPath: `${basePath}${layer.route.path}`,
        });
      });
    } else if (layer.name === 'router' || layer.name === 'bound dispatch') {
      // Nested router
      const path = layer.regexp
        ? layer.regexp
            .toString()
            .replace(/^\^\\\/?/, '')
            .replace(/\\\//g, '/')
            .replace(/\$\/i$/, '')
            .replace(/\([^)]*\)/g, '') // Remove regex groups
            .replace(/\?/g, '') // Remove optional markers
        : '';
      
      const newBasePath = basePath + path;
      extractRoutes(layer.handle, newBasePath, routes);
    }
  });

  return routes;
}

/**
 * Get all registered routes from Express app
 */
export function getAllRoutes(app: Express): RouteInfo[] {
  const routes: RouteInfo[] = [];
  
  if (!app || !app._router) {
    return routes;
  }

  // Extract routes from main app
  extractRoutes(app._router, '', routes);

  // Remove duplicates and sort
  const uniqueRoutes = Array.from(
    new Map(routes.map(r => [`${r.method}:${r.fullPath}`, r])).values()
  );

  // Filter to only API routes
  const apiRoutes = uniqueRoutes.filter(r => 
    r.fullPath.startsWith('/api/') || r.fullPath.startsWith('/api/v1/')
  );

  // Normalize paths (remove /api/v1 prefix, keep /api prefix)
  return apiRoutes.map(route => ({
    ...route,
    path: route.fullPath.replace(/^\/api\/v1/, '/api/v1').replace(/^\/api/, '/api'),
    fullPath: route.fullPath,
  })).sort((a, b) => {
    // Sort by method, then path
    if (a.method !== b.method) {
      return a.method.localeCompare(b.method);
    }
    return a.fullPath.localeCompare(b.fullPath);
  });
}

/**
 * Get routes grouped by base path
 */
export function getRoutesByBasePath(routes: RouteInfo[]): Record<string, RouteInfo[]> {
  const grouped: Record<string, RouteInfo[]> = {};
  
  routes.forEach(route => {
    // Extract base path (e.g., /api/v1/jobs from /api/v1/jobs/:id)
    const baseMatch = route.fullPath.match(/^(\/api(?:\/v1)?\/[^\/:]+)/);
    const basePath = baseMatch ? baseMatch[1] : route.fullPath.split('/').slice(0, 3).join('/');
    
    if (!grouped[basePath]) {
      grouped[basePath] = [];
    }
    grouped[basePath].push(route);
  });

  return grouped;
}

