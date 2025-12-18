/**
 * Service Control API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { serviceControlRouter } from '../../routes/service-control';

const app = express();
app.use(express.json());
app.use('/api/service', serviceControlRouter);

describe('Service Control API Integration Tests', () => {
  describe('GET /api/service/status', () => {
    it('should get service status', async () => {
      const response = await request(app)
        .get('/api/service/status')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('status');
      expect(response.body.data).toHaveProperty('healthy');
      expect(response.body.data).toHaveProperty('timestamp');
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/service/status')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .get('/api/service/status')
        .set('Authorization', 'Bearer staff-api-key')
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /api/service/restart', () => {
    it('should restart service', async () => {
      // Note: In real tests, this might actually restart the service
      const response = await request(app)
        .post('/api/service/restart')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBeDefined();
    });
  });

  describe('GET /api/service/logs', () => {
    it('should get service logs', async () => {
      const response = await request(app)
        .get('/api/service/logs')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    it('should accept lines parameter', async () => {
      const response = await request(app)
        .get('/api/service/logs?lines=50')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toBeDefined();
    });
  });
});

