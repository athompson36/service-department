/**
 * Health API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { healthRouter } from '../../routes/health';

const app = express();
app.use(express.json());
app.use('/api/health', healthRouter);

describe('Health API Integration Tests', () => {
  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('GET /api/health/database', () => {
    it('should check database health', async () => {
      const response = await request(app)
        .get('/api/health/database')
        .expect(200);

      expect(response.body.data).toHaveProperty('status');
      expect(response.body.data).toHaveProperty('responseTime');
    });
  });

  describe('GET /api/health/endpoints', () => {
    it('should get endpoint health metrics', async () => {
      // Note: This requires admin authentication in real tests
      const response = await request(app)
        .get('/api/health/endpoints')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body).toHaveProperty('summary');
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/health/endpoints')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('GET /api/health/endpoints/:path', () => {
    it('should get detailed metrics for a specific endpoint', async () => {
      const response = await request(app)
        .get('/api/health/endpoints/api/jobs')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('path');
      expect(response.body.data).toHaveProperty('method');
    });
  });

  describe('GET /api/health/metrics', () => {
    it('should get system metrics', async () => {
      const response = await request(app)
        .get('/api/health/metrics')
        .expect(200);

      expect(response.body.data).toHaveProperty('uptime');
      expect(response.body.data).toHaveProperty('memory');
    });
  });
});

