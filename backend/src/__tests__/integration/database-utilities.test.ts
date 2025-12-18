/**
 * Database Utilities API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { databaseUtilitiesRouter } from '../../routes/database-utilities';

const app = express();
app.use(express.json());
app.use('/api/database-utilities', databaseUtilitiesRouter);

describe('Database Utilities API Integration Tests', () => {
  describe('GET /api/database-utilities/status', () => {
    it('should get database status', async () => {
      const response = await request(app)
        .get('/api/database-utilities/status')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('overall');
      expect(response.body.data).toHaveProperty('tables');
      expect(response.body.data.tables).toBeInstanceOf(Array);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/database-utilities/status')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .get('/api/database-utilities/status')
        .set('Authorization', 'Bearer staff-api-key')
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /api/database-utilities/backup', () => {
    it('should create database backup', async () => {
      const response = await request(app)
        .post('/api/database-utilities/backup')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('backupPath');
    });
  });

  describe('POST /api/database-utilities/vacuum', () => {
    it('should run database vacuum', async () => {
      const response = await request(app)
        .post('/api/database-utilities/vacuum')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/database-utilities/query', () => {
    it('should execute safe query', async () => {
      const response = await request(app)
        .get('/api/database-utilities/query')
        .set('Authorization', 'Bearer admin-api-key')
        .query({ sql: 'SELECT COUNT(*) FROM "Part"' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should reject dangerous queries', async () => {
      const response = await request(app)
        .get('/api/database-utilities/query')
        .set('Authorization', 'Bearer admin-api-key')
        .query({ sql: 'DROP TABLE "Part"' })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

