/**
 * Payments API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { paymentsRouter } from '../../routes/payments';

const app = express();
app.use(express.json());
app.use('/api/payments', paymentsRouter);

describe('Payments API Integration Tests', () => {
  describe('POST /api/payments/customer', () => {
    it('should process a customer payment', async () => {
      const paymentData = {
        invoiceId: 'invoice-123',
        amount: 100.00,
        paymentMethod: 'check',
        paymentDate: '2025-12-18',
      };
      
      const response = await request(app)
        .post('/api/payments/customer')
        .send(paymentData)
        .expect(200);

      expect(response.body.data).toHaveProperty('invoiceId', 'invoice-123');
      expect(response.body.data.amount).toBe(100.00);
    });

    it('should reject invalid payment data', async () => {
      const response = await request(app)
        .post('/api/payments/customer')
        .send({
          // Missing required fields
          amount: 100.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/payments/by-job/:jobId', () => {
    it('should get payments for a job', async () => {
      const response = await request(app)
        .get('/api/payments/by-job/job-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should return 404 for invalid job ID format', async () => {
      const response = await request(app)
        .get('/api/payments/by-job/invalid id')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/payments/cash-flow', () => {
    it('should get cash flow data', async () => {
      const response = await request(app)
        .get('/api/payments/cash-flow?startDate=2025-12-01&endDate=2025-12-31')
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    it('should reject missing date parameters', async () => {
      const response = await request(app)
        .get('/api/payments/cash-flow')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

