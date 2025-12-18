/**
 * Bookkeeping API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { bookkeepingRouter } from '../../routes/bookkeeping';

const app = express();
app.use(express.json());
app.use('/api/bookkeeping', bookkeepingRouter);

describe('Bookkeeping API Integration Tests', () => {
  describe('POST /api/bookkeeping/categorize', () => {
    it('should categorize a transaction', async () => {
      const transactionData = {
        description: 'Wire purchase',
        amount: 50.00,
        type: 'expense',
        date: '2025-12-18',
      };
      
      const response = await request(app)
        .post('/api/bookkeeping/categorize')
        .send(transactionData)
        .expect(200);

      expect(response.body.data).toHaveProperty('category');
      expect(response.body.data).toHaveProperty('accountCode');
      expect(response.body.data).toHaveProperty('taxDeductible');
    });

    it('should reject invalid transaction data', async () => {
      const response = await request(app)
        .post('/api/bookkeeping/categorize')
        .send({
          // Missing required fields
          amount: 50.00,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/bookkeeping/reconcile', () => {
    it('should reconcile transactions', async () => {
      const reconcileData = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };
      
      const response = await request(app)
        .post('/api/bookkeeping/reconcile')
        .send(reconcileData)
        .expect(200);

      expect(response.body.data).toHaveProperty('matched');
      expect(response.body.data).toHaveProperty('unmatched');
      expect(response.body.data).toHaveProperty('discrepancies');
    });

    it('should reject missing date parameters', async () => {
      const response = await request(app)
        .post('/api/bookkeeping/reconcile')
        .send({
          startDate: '2025-12-01',
          // Missing endDate
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/bookkeeping/reports', () => {
    it('should generate financial report', async () => {
      const reportData = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
        reportType: 'profit-loss',
      };
      
      const response = await request(app)
        .post('/api/bookkeeping/reports')
        .send(reportData)
        .expect(200);

      expect(response.body.data).toHaveProperty('period');
      expect(response.body.data).toHaveProperty('income');
      expect(response.body.data).toHaveProperty('expenses');
    });

    it('should reject invalid report type', async () => {
      const response = await request(app)
        .post('/api/bookkeeping/reports')
        .send({
          startDate: '2025-12-01',
          endDate: '2025-12-31',
          reportType: 'invalid-type',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

