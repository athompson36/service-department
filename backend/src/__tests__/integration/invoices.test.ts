/**
 * Invoices API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { invoicesRouter } from '../../routes/invoices';
import { createMockInvoice, createMockJob } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/invoices', invoicesRouter);

describe('Invoices API Integration Tests', () => {
  let createdInvoiceId: string;

  describe('POST /api/invoices', () => {
    it('should create a new invoice', async () => {
      const invoiceData = {
        jobId: 'job-123',
        customerId: 'customer-123',
        subtotal: 100.00,
        tax: 10.00,
        total: 110.00,
        status: 'draft',
      };
      
      const response = await request(app)
        .post('/api/invoices')
        .send(invoiceData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.total).toBe(110.00);
      createdInvoiceId = response.body.data.id;
    });

    it('should reject invalid invoice data', async () => {
      const response = await request(app)
        .post('/api/invoices')
        .send({
          // Missing required fields
          subtotal: 100.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/invoices', () => {
    it('should list all invoices', async () => {
      const response = await request(app)
        .get('/api/invoices')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter invoices by jobId', async () => {
      const response = await request(app)
        .get('/api/invoices?jobId=job-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter invoices by status', async () => {
      const response = await request(app)
        .get('/api/invoices?status=draft')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/invoices/:id', () => {
    it('should get a specific invoice', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/invoices')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/invoices/${createdInvoiceId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdInvoiceId);
    });

    it('should return 404 for non-existent invoice', async () => {
      const response = await request(app)
        .get('/api/invoices/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/invoices/:id', () => {
    it('should update an invoice', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/invoices')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/invoices/${createdInvoiceId}`)
        .send({
          subtotal: 150.00,
          tax: 15.00,
          total: 165.00,
        })
        .expect(200);

      expect(response.body.data.total).toBe(165.00);
    });
  });

  describe('POST /api/invoices/:id/approve', () => {
    it('should approve an invoice', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/invoices')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/invoices/${createdInvoiceId}/approve`)
        .expect(200);

      expect(response.body.data.status).toBe('approved');
      expect(response.body.data.approvedAt).toBeDefined();
    });
  });

  describe('POST /api/invoices/:id/mark-paid', () => {
    it('should mark invoice as paid', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/invoices')
          .send({
            jobId: 'job-123',
            customerId: 'customer-123',
            subtotal: 100.00,
            tax: 10.00,
            total: 110.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/invoices/${createdInvoiceId}/mark-paid`)
        .send({ paidAmount: 110.00 })
        .expect(200);

      expect(response.body.data.status).toBe('paid');
      expect(response.body.data.paidAt).toBeDefined();
    });
  });
});

