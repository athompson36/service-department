/**
 * Tax API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { taxRouter } from '../../routes/tax';

const app = express();
app.use(express.json());
app.use('/api/tax', taxRouter);

describe('Tax API Integration Tests', () => {
  describe('POST /api/tax/calculate-sales-tax', () => {
    it('should calculate sales tax', async () => {
      const response = await request(app)
        .post('/api/tax/calculate-sales-tax')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          amount: 100.00,
          state: 'CA',
          city: 'Los Angeles',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('salesTax');
      expect(response.body.data).toHaveProperty('salesTaxRate');
    });

    it('should reject missing required fields', async () => {
      const response = await request(app)
        .post('/api/tax/calculate-sales-tax')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          amount: 100.00,
          // Missing state
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid amount', async () => {
      const response = await request(app)
        .post('/api/tax/calculate-sales-tax')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          amount: -100.00,
          state: 'CA',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .post('/api/tax/calculate-sales-tax')
        .set('Authorization', 'Bearer staff-api-key')
        .send({
          amount: 100.00,
          state: 'CA',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /api/tax/categorize-expense', () => {
    it('should categorize tax expense', async () => {
      const response = await request(app)
        .post('/api/tax/categorize-expense')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          description: 'Wire purchase',
          amount: 50.00,
          category: 'Materials',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('taxDeductible');
      expect(response.body.data).toHaveProperty('taxCategory');
    });

    it('should reject missing required fields', async () => {
      const response = await request(app)
        .post('/api/tax/categorize-expense')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          description: 'Test expense',
          // Missing amount and category
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/tax/summary', () => {
    it('should generate tax summary', async () => {
      const response = await request(app)
        .post('/api/tax/summary')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          startDate: '2025-01-01',
          endDate: '2025-12-31',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('period');
      expect(response.body.data).toHaveProperty('byCategory');
    });

    it('should reject missing date parameters', async () => {
      const response = await request(app)
        .post('/api/tax/summary')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          startDate: '2025-01-01',
          // Missing endDate
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

