/**
 * Cost Savings API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { costSavingsRouter } from '../../routes/cost-savings';

const app = express();
app.use(express.json());
app.use('/api/cost-savings', costSavingsRouter);

describe('Cost Savings API Integration Tests', () => {
  let createdSavingsId: string;

  describe('GET /api/cost-savings/summary', () => {
    it('should get monthly savings summary', async () => {
      const response = await request(app)
        .get('/api/cost-savings/summary')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });
  });

  describe('GET /api/cost-savings/monthly', () => {
    it('should get total monthly savings', async () => {
      const response = await request(app)
        .get('/api/cost-savings/monthly')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalMonthly');
    });
  });

  describe('GET /api/cost-savings', () => {
    it('should list all cost savings records', async () => {
      const response = await request(app)
        .get('/api/cost-savings')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by category', async () => {
      const response = await request(app)
        .get('/api/cost-savings?category=Time%20Saved')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should reject invalid limit', async () => {
      const response = await request(app)
        .get('/api/cost-savings?limit=2000')
        .set('Authorization', 'Bearer test-api-key')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/cost-savings', () => {
    it('should create a cost savings record', async () => {
      const savingsData = {
        category: 'Time Saved',
        description: 'Automated job scheduling',
        amount: 500.00,
        month: '2025-12',
      };
      
      const response = await request(app)
        .post('/api/cost-savings')
        .set('Authorization', 'Bearer admin-api-key')
        .send(savingsData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.category).toBe('Time Saved');
      createdSavingsId = response.body.data.id;
    });

    it('should reject invalid savings data', async () => {
      const response = await request(app)
        .post('/api/cost-savings')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          // Missing required fields
          category: 'Time Saved',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/cost-savings/:id', () => {
    it('should update a cost savings record', async () => {
      if (!createdSavingsId) {
        const createResponse = await request(app)
          .post('/api/cost-savings')
          .set('Authorization', 'Bearer admin-api-key')
          .send({
            category: 'Time Saved',
            description: 'Test',
            amount: 100.00,
            month: '2025-12',
          });
        createdSavingsId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/cost-savings/${createdSavingsId}`)
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          amount: 600.00,
        })
        .expect(200);

      expect(response.body.data.amount).toBe(600.00);
    });
  });
});

