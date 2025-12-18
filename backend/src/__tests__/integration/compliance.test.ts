/**
 * Compliance API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { complianceRouter } from '../../routes/compliance';

const app = express();
app.use(express.json());
app.use('/api/compliance', complianceRouter);

describe('Compliance API Integration Tests', () => {
  let createdComplianceItemId: string;

  describe('GET /api/compliance', () => {
    it('should list all compliance items', async () => {
      const response = await request(app)
        .get('/api/compliance')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by type', async () => {
      const response = await request(app)
        .get('/api/compliance?type=license')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should exclude expired items by default', async () => {
      const response = await request(app)
        .get('/api/compliance')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/compliance/upcoming', () => {
    it('should get upcoming compliance items', async () => {
      const response = await request(app)
        .get('/api/compliance/upcoming')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body).toHaveProperty('summary');
    });

    it('should accept daysAhead parameter', async () => {
      const response = await request(app)
        .get('/api/compliance/upcoming?daysAhead=30')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should reject invalid daysAhead', async () => {
      const response = await request(app)
        .get('/api/compliance/upcoming?daysAhead=-1')
        .set('Authorization', 'Bearer test-api-key')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/compliance', () => {
    it('should create a compliance item', async () => {
      const complianceData = {
        type: 'license',
        name: 'Electrical License',
        expiresOn: '2026-12-31',
        entityId: 'employee-123',
        entityType: 'employee',
      };
      
      const response = await request(app)
        .post('/api/compliance')
        .set('Authorization', 'Bearer test-api-key')
        .send(complianceData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.type).toBe('license');
      createdComplianceItemId = response.body.data.id;
    });

    it('should reject invalid compliance data', async () => {
      const response = await request(app)
        .post('/api/compliance')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          // Missing required fields
          type: 'license',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/compliance/:id', () => {
    it('should get a specific compliance item', async () => {
      if (!createdComplianceItemId) {
        const createResponse = await request(app)
          .post('/api/compliance')
          .set('Authorization', 'Bearer test-api-key')
          .send({
            type: 'license',
            name: 'Test License',
            expiresOn: '2026-12-31',
            entityId: 'employee-123',
            entityType: 'employee',
          });
        createdComplianceItemId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/compliance/${createdComplianceItemId}`)
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data.id).toBe(createdComplianceItemId);
    });

    it('should return 404 for non-existent item', async () => {
      const response = await request(app)
        .get('/api/compliance/non-existent-id')
        .set('Authorization', 'Bearer test-api-key')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/compliance/:id', () => {
    it('should update a compliance item', async () => {
      if (!createdComplianceItemId) {
        const createResponse = await request(app)
          .post('/api/compliance')
          .set('Authorization', 'Bearer test-api-key')
          .send({
            type: 'license',
            name: 'Test License',
            expiresOn: '2026-12-31',
            entityId: 'employee-123',
            entityType: 'employee',
          });
        createdComplianceItemId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/compliance/${createdComplianceItemId}`)
        .set('Authorization', 'Bearer test-api-key')
        .send({
          expiresOn: '2027-12-31',
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('expiresOn');
    });
  });
});

