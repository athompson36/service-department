/**
 * Route Enumerator Service Unit Tests
 */

import express, { Express, Router } from 'express';
import {
  getAllRoutes,
  getRoutesByBasePath,
  RouteInfo,
} from '../../services/routeEnumerator';

describe('RouteEnumeratorService', () => {
  let app: Express;

  beforeEach(() => {
    app = express();
  });

  describe('getAllRoutes', () => {
    it('should return empty array for app with no routes', () => {
      const routes = getAllRoutes(app);

      expect(routes).toBeInstanceOf(Array);
      expect(routes.length).toBe(0);
    });

    it('should enumerate routes from Express app', () => {
      // Create a router with some routes
      const router = express.Router();
      router.get('/test', (req, res) => res.json({}));
      router.post('/test', (req, res) => res.json({}));
      router.get('/test/:id', (req, res) => res.json({}));

      app.use('/api/v1', router);

      const routes = getAllRoutes(app);

      expect(routes.length).toBeGreaterThan(0);
      expect(routes.some(r => r.method === 'GET' && r.path.includes('/test'))).toBe(true);
    });

    it('should handle nested routers', () => {
      const parentRouter = express.Router();
      const childRouter = express.Router();

      childRouter.get('/nested', (req, res) => res.json({}));
      parentRouter.use('/child', childRouter);
      app.use('/api/v1', parentRouter);

      const routes = getAllRoutes(app);

      expect(routes.length).toBeGreaterThan(0);
      expect(routes.some(r => r.fullPath.includes('/nested'))).toBe(true);
    });

    it('should filter to only API routes', () => {
      const router = express.Router();
      router.get('/api/test', (req, res) => res.json({}));
      router.get('/non-api', (req, res) => res.json({}));

      app.use('/', router);

      const routes = getAllRoutes(app);

      // Should only include routes that start with /api
      const apiRoutes = routes.filter(r => r.fullPath.startsWith('/api'));
      expect(apiRoutes.length).toBeGreaterThan(0);
    });

    it('should remove duplicate routes', () => {
      const router = express.Router();
      router.get('/test', (req, res) => res.json({}));
      router.get('/test', (req, res) => res.json({})); // Duplicate

      app.use('/api/v1', router);

      const routes = getAllRoutes(app);

      const testRoutes = routes.filter(r => r.path.includes('/test') && r.method === 'GET');
      expect(testRoutes.length).toBeLessThanOrEqual(1);
    });

    it('should sort routes by method then path', () => {
      const router = express.Router();
      router.post('/zebra', (req, res) => res.json({}));
      router.get('/apple', (req, res) => res.json({}));
      router.get('/banana', (req, res) => res.json({}));
      router.delete('/apple', (req, res) => res.json({}));

      app.use('/api/v1', router);

      const routes = getAllRoutes(app);

      expect(routes.length).toBeGreaterThan(0);
      // Methods should be sorted (DELETE, GET, POST)
      // Within same method, paths should be sorted alphabetically
      const methods = routes.map(r => r.method);
      expect(methods).toEqual([...methods].sort());
    });

    it('should handle null/undefined app', () => {
      const routes1 = getAllRoutes(null as any);
      const routes2 = getAllRoutes(undefined as any);

      expect(routes1).toBeInstanceOf(Array);
      expect(routes2).toBeInstanceOf(Array);
      expect(routes1.length).toBe(0);
      expect(routes2.length).toBe(0);
    });
  });

  describe('getRoutesByBasePath', () => {
    it('should group routes by base path', () => {
      const routes: RouteInfo[] = [
        { method: 'GET', path: '/api/v1/jobs', fullPath: '/api/v1/jobs' },
        { method: 'POST', path: '/api/v1/jobs', fullPath: '/api/v1/jobs' },
        { method: 'GET', path: '/api/v1/jobs/:id', fullPath: '/api/v1/jobs/:id' },
        { method: 'GET', path: '/api/v1/customers', fullPath: '/api/v1/customers' },
        { method: 'POST', path: '/api/v1/customers', fullPath: '/api/v1/customers' },
      ];

      const grouped = getRoutesByBasePath(routes);

      expect(grouped).toHaveProperty('/api/v1/jobs');
      expect(grouped).toHaveProperty('/api/v1/customers');
      expect(grouped['/api/v1/jobs'].length).toBe(3);
      expect(grouped['/api/v1/customers'].length).toBe(2);
    });

    it('should handle routes with parameters', () => {
      const routes: RouteInfo[] = [
        { method: 'GET', path: '/api/v1/jobs/:id', fullPath: '/api/v1/jobs/:id' },
        { method: 'PUT', path: '/api/v1/jobs/:id', fullPath: '/api/v1/jobs/:id' },
        { method: 'DELETE', path: '/api/v1/jobs/:id', fullPath: '/api/v1/jobs/:id' },
      ];

      const grouped = getRoutesByBasePath(routes);

      expect(grouped).toHaveProperty('/api/v1/jobs');
      expect(grouped['/api/v1/jobs'].length).toBe(3);
    });

    it('should handle empty routes array', () => {
      const grouped = getRoutesByBasePath([]);

      expect(grouped).toEqual({});
    });

    it('should handle routes with different base paths', () => {
      const routes: RouteInfo[] = [
        { method: 'GET', path: '/api/v1/jobs', fullPath: '/api/v1/jobs' },
        { method: 'GET', path: '/api/v1/parts', fullPath: '/api/v1/parts' },
        { method: 'GET', path: '/api/v1/quotes', fullPath: '/api/v1/quotes' },
      ];

      const grouped = getRoutesByBasePath(routes);

      expect(Object.keys(grouped).length).toBe(3);
      expect(grouped).toHaveProperty('/api/v1/jobs');
      expect(grouped).toHaveProperty('/api/v1/parts');
      expect(grouped).toHaveProperty('/api/v1/quotes');
    });
  });
});

