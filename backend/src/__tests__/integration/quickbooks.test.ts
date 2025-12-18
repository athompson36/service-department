/**
 * QuickBooks API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { quickbooksRouter } from '../../routes/quickbooks';

const app = express();
app.use(express.json());
app.use('/api/quickbooks', quickbooksRouter);

describe('QuickBooks API Integration Tests', () => {
  describe('POST /api/quickbooks/configure', () => {
    it('should configure QuickBooks connection', async () => {
      const configData = {
        consumerKey: 'test-consumer-key',
        consumerSecret: 'test-consumer-secret',
        oauthToken: 'test-oauth-token',
        oauthTokenSecret: 'test-oauth-token-secret',
        realmId: 'test-realm-id',
        useSandbox: true,
      };
      
      const response = await request(app)
        .post('/api/quickbooks/configure')
        .send(configData)
        .expect(200);

      expect(response.body.message).toBe('QuickBooks configured successfully');
      expect(response.body.configured).toBe(true);
    });

    it('should reject missing credentials', async () => {
      const response = await request(app)
        .post('/api/quickbooks/configure')
        .send({
          consumerKey: 'test-key',
          // Missing other required fields
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/quickbooks/status', () => {
    it('should check QuickBooks connection status', async () => {
      const response = await request(app)
        .get('/api/quickbooks/status')
        .expect(200);

      expect(response.body.data).toHaveProperty('configured');
    });
  });

  describe('POST /api/quickbooks/invoices/:id/export', () => {
    it('should export invoice to QuickBooks', async () => {
      const response = await request(app)
        .post('/api/quickbooks/invoices/invoice-123/export')
        .expect(200);

      expect(response.body.data).toHaveProperty('quickbooksId');
    });

    it('should reject invalid invoice ID format', async () => {
      const response = await request(app)
        .post('/api/quickbooks/invoices/invalid id/export')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/quickbooks/supplier-invoices/:id/export', () => {
    it('should export supplier invoice to QuickBooks', async () => {
      const response = await request(app)
        .post('/api/quickbooks/supplier-invoices/supplier-invoice-123/export')
        .expect(200);

      expect(response.body.data).toHaveProperty('quickbooksId');
    });
  });

  describe('GET /api/quickbooks/chart-of-accounts', () => {
    it('should get chart of accounts', async () => {
      const response = await request(app)
        .get('/api/quickbooks/chart-of-accounts')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/quickbooks/sync/chart-of-accounts', () => {
    it('should sync chart of accounts', async () => {
      const response = await request(app)
        .post('/api/quickbooks/sync/chart-of-accounts')
        .expect(200);

      expect(response.body.message).toBeDefined();
    });
  });
});

