/**
 * Purchase Orders API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { purchaseOrdersRouter } from '../../routes/purchase-orders';

const app = express();
app.use(express.json());
app.use('/api/purchase-orders', purchaseOrdersRouter);

describe('Purchase Orders API Integration Tests', () => {
  let createdPurchaseOrderId: string;

  describe('POST /api/purchase-orders', () => {
    it('should create a new purchase order', async () => {
      const poData = {
        jobId: 'job-123',
        supplierId: 'supplier-123',
        items: [
          {
            partId: 'part-123',
            quantity: 10,
            unitCost: 5.00,
          },
        ],
        subtotal: 50.00,
        tax: 5.00,
        total: 55.00,
      };
      
      const response = await request(app)
        .post('/api/purchase-orders')
        .send(poData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.total).toBe(55.00);
      createdPurchaseOrderId = response.body.data.id;
    });

    it('should reject invalid purchase order data', async () => {
      const response = await request(app)
        .post('/api/purchase-orders')
        .send({
          // Missing required fields
          subtotal: 50.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/purchase-orders', () => {
    it('should list all purchase orders', async () => {
      const response = await request(app)
        .get('/api/purchase-orders')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter purchase orders by jobId', async () => {
      const response = await request(app)
        .get('/api/purchase-orders?jobId=job-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter purchase orders by status', async () => {
      const response = await request(app)
        .get('/api/purchase-orders?status=draft')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/purchase-orders/:id', () => {
    it('should get a specific purchase order', async () => {
      if (!createdPurchaseOrderId) {
        const createResponse = await request(app)
          .post('/api/purchase-orders')
          .send({
            jobId: 'job-123',
            supplierId: 'supplier-123',
            items: [{ partId: 'part-123', quantity: 10, unitCost: 5.00 }],
            subtotal: 50.00,
            tax: 5.00,
            total: 55.00,
          });
        createdPurchaseOrderId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/purchase-orders/${createdPurchaseOrderId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdPurchaseOrderId);
    });

    it('should return 404 for non-existent purchase order', async () => {
      const response = await request(app)
        .get('/api/purchase-orders/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/purchase-orders/:id/issue', () => {
    it('should issue a purchase order', async () => {
      if (!createdPurchaseOrderId) {
        const createResponse = await request(app)
          .post('/api/purchase-orders')
          .send({
            jobId: 'job-123',
            supplierId: 'supplier-123',
            items: [{ partId: 'part-123', quantity: 10, unitCost: 5.00 }],
            subtotal: 50.00,
            tax: 5.00,
            total: 55.00,
          });
        createdPurchaseOrderId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/purchase-orders/${createdPurchaseOrderId}/issue`)
        .expect(200);

      expect(response.body.data.status).toBe('issued');
      expect(response.body.data.issuedAt).toBeDefined();
    });
  });
});

