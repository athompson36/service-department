/**
 * Bank Accounts API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { bankAccountsRouter } from '../../routes/bank-accounts';

const app = express();
app.use(express.json());
app.use('/api/bank-accounts', bankAccountsRouter);

describe('Bank Accounts API Integration Tests', () => {
  describe('POST /api/bank-accounts/link-token', () => {
    it('should create Plaid link token', async () => {
      const response = await request(app)
        .post('/api/bank-accounts/link-token')
        .set('Authorization', 'Bearer test-api-key')
        .send({ userId: 'user-123' })
        .expect(200);

      expect(response.body.data).toHaveProperty('linkToken');
    });

    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .post('/api/bank-accounts/link-token')
        .set('Authorization', 'Bearer test-api-key')
        .send({ userId: 'invalid id' })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .post('/api/bank-accounts/link-token')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/bank-accounts/exchange-token', () => {
    it('should exchange public token', async () => {
      const response = await request(app)
        .post('/api/bank-accounts/exchange-token')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          publicToken: 'test-public-token',
          accountName: 'Test Account',
        })
        .expect(200);

      expect(response.body.data).toBeDefined();
      expect(response.body.message).toBe('Bank account connected successfully');
    });

    it('should reject missing public token', async () => {
      const response = await request(app)
        .post('/api/bank-accounts/exchange-token')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          accountName: 'Test Account',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/bank-accounts', () => {
    it('should list all bank accounts', async () => {
      const response = await request(app)
        .get('/api/bank-accounts')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by active status', async () => {
      const response = await request(app)
        .get('/api/bank-accounts?activeOnly=true')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/bank-accounts/:id', () => {
    it('should get a specific bank account', async () => {
      const response = await request(app)
        .get('/api/bank-accounts/bank-account-123')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
    });

    it('should return 404 for non-existent account', async () => {
      const response = await request(app)
        .get('/api/bank-accounts/non-existent-id')
        .set('Authorization', 'Bearer test-api-key')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });
});

