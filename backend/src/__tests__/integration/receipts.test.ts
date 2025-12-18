/**
 * Receipts API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { receiptsRouter } from '../../routes/receipts';

const app = express();
app.use(express.json());
app.use('/api/receipts', receiptsRouter);

describe('Receipts API Integration Tests', () => {
  let createdReceiptId: string;

  describe('POST /api/receipts', () => {
    it('should create a new receipt', async () => {
      const receiptData = {
        merchant: 'Test Store',
        date: '2025-12-18',
        total: 123.45,
        items: [
          { description: 'Test Item', amount: 123.45 },
        ],
      };
      
      const response = await request(app)
        .post('/api/receipts')
        .send(receiptData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.merchant).toBe('Test Store');
      createdReceiptId = response.body.data.id;
    });

    it('should reject invalid receipt data', async () => {
      const response = await request(app)
        .post('/api/receipts')
        .send({
          // Missing required fields
          merchant: 'Test Store',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/receipts/upload', () => {
    it('should upload and process receipt image', async () => {
      // Note: In real tests, you'd use a test image file
      const response = await request(app)
        .post('/api/receipts/upload')
        .attach('image', Buffer.from('fake-image-data'), 'receipt.jpg')
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('merchant');
    });
  });

  describe('GET /api/receipts', () => {
    it('should list all receipts', async () => {
      const response = await request(app)
        .get('/api/receipts')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter receipts by date range', async () => {
      const response = await request(app)
        .get('/api/receipts?startDate=2025-12-01&endDate=2025-12-31')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/receipts/:id', () => {
    it('should get a specific receipt', async () => {
      if (!createdReceiptId) {
        const createResponse = await request(app)
          .post('/api/receipts')
          .send({
            merchant: 'Test Store',
            date: '2025-12-18',
            total: 123.45,
            items: [],
          });
        createdReceiptId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/receipts/${createdReceiptId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdReceiptId);
    });

    it('should return 404 for non-existent receipt', async () => {
      const response = await request(app)
        .get('/api/receipts/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/receipts/:id', () => {
    it('should update a receipt', async () => {
      if (!createdReceiptId) {
        const createResponse = await request(app)
          .post('/api/receipts')
          .send({
            merchant: 'Test Store',
            date: '2025-12-18',
            total: 123.45,
            items: [],
          });
        createdReceiptId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/receipts/${createdReceiptId}`)
        .send({
          merchant: 'Updated Store',
          total: 150.00,
        })
        .expect(200);

      expect(response.body.data.merchant).toBe('Updated Store');
    });
  });
});

