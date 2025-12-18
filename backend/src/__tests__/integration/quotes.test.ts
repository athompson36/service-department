/**
 * Quotes API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { quotesRouter } from '../../routes/quotes';
import { createMockQuote, createMockJob } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/quotes', quotesRouter);

describe('Quotes API Integration Tests', () => {
  let createdQuoteId: string;

  describe('POST /api/quotes', () => {
    it('should create a new quote', async () => {
      const quoteData = {
        jobId: 'job-123',
        customerId: 'customer-123',
        subtotal: 100.00,
        tax: 10.00,
        total: 110.00,
      };
      
      const response = await request(app)
        .post('/api/quotes')
        .send(quoteData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.total).toBe(110.00);
      createdQuoteId = response.body.data.id;
    });

    it('should reject invalid quote data', async () => {
      const response = await request(app)
        .post('/api/quotes')
        .send({
          // Missing required fields
          subtotal: 100.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/quotes', () => {
    it('should list all quotes', async () => {
      const response = await request(app)
        .get('/api/quotes')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter quotes by status', async () => {
      const response = await request(app)
        .get('/api/quotes?status=draft')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/quotes/:id', () => {
    it('should get a specific quote', async () => {
      if (!createdQuoteId) {
        const createResponse = await request(app)
          .post('/api/quotes')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdQuoteId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/quotes/${createdQuoteId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdQuoteId);
    });

    it('should return 404 for non-existent quote', async () => {
      const response = await request(app)
        .get('/api/quotes/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/quotes/:id', () => {
    it('should update a quote', async () => {
      if (!createdQuoteId) {
        const createResponse = await request(app)
          .post('/api/quotes')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdQuoteId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/quotes/${createdQuoteId}`)
        .send({
          subtotal: 150.00,
          tax: 15.00,
          total: 165.00,
        })
        .expect(200);

      expect(response.body.data.total).toBe(165.00);
    });
  });

  describe('POST /api/quotes/:id/approve', () => {
    it('should approve a quote', async () => {
      if (!createdQuoteId) {
        const createResponse = await request(app)
          .post('/api/quotes')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdQuoteId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/quotes/${createdQuoteId}/approve`)
        .expect(200);

      expect(response.body.data.status).toBe('approved');
      expect(response.body.data.approvedAt).toBeDefined();
    });
  });
});

