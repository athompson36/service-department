/**
 * Health Monitoring Service Unit Tests
 */

import {
  recordEndpointMetric,
  getEndpointHealth,
  checkDatabaseHealth,
  getSystemHealth,
} from '../../services/healthMonitoringService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    $queryRaw: jest.fn(),
  },
  getPoolStats: jest.fn(),
}));

describe('HealthMonitoringService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('recordEndpointMetric', () => {
    it('should record successful endpoint metric', () => {
      recordEndpointMetric('/api/jobs', 'GET', 150, true);

      const health = getEndpointHealth(false, []);
      const endpoint = health.find(e => e.path === '/api/jobs' && e.method === 'GET');

      expect(endpoint).toBeDefined();
      expect(endpoint?.requestCount).toBeGreaterThan(0);
    });

    it('should record failed endpoint metric', () => {
      recordEndpointMetric('/api/jobs', 'POST', 200, false, 'Validation error');

      const health = getEndpointHealth(false, []);
      const endpoint = health.find(e => e.path === '/api/jobs' && e.method === 'POST');

      expect(endpoint).toBeDefined();
      expect(endpoint?.errorRate).toBeGreaterThan(0);
    });
  });

  describe('getEndpointHealth', () => {
    it('should return endpoint health data', () => {
      recordEndpointMetric('/api/jobs', 'GET', 100, true);

      const health = getEndpointHealth(false, []);

      expect(health).toBeInstanceOf(Array);
      expect(health.length).toBeGreaterThan(0);
    });

    it('should include all registered routes when requested', () => {
      const allRoutes = [
        { method: 'GET', path: '/api/customers' },
        { method: 'POST', path: '/api/jobs' },
      ];

      const health = getEndpointHealth(true, allRoutes);

      expect(health.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('checkDatabaseHealth', () => {
    it('should check database health successfully', async () => {
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      const { getPoolStats } = require('../../lib/prisma');
      getPoolStats.mockReturnValue({
        total: 10,
        idle: 8,
        waiting: 0,
        active: 2,
      });

      const health = await checkDatabaseHealth();

      expect(health).toHaveProperty('status');
      expect(health).toHaveProperty('responseTime');
      expect(health.status).toBe('healthy');
    });

    it('should detect database errors', async () => {
      (prisma.$queryRaw as jest.Mock).mockRejectedValue(new Error('Connection failed'));

      const health = await checkDatabaseHealth();

      expect(health.status).toBe('down');
      expect(health.error).toBeDefined();
    });
  });

  describe('getSystemHealth', () => {
    it('should get complete system health', async () => {
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      const { getPoolStats } = require('../../lib/prisma');
      getPoolStats.mockReturnValue({
        total: 10,
        idle: 8,
        waiting: 0,
        active: 2,
      });

      const health = await getSystemHealth();

      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('database');
      expect(health).toHaveProperty('endpoints');
      expect(health).toHaveProperty('memory');
      expect(health).toHaveProperty('uptime');
    });
  });
});

