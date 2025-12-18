/**
 * Supplier Invoices API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { supplierInvoicesRouter } from '../../routes/supplier-invoices';

const app = express();
app.use(express.json());
app.use('/api/supplier-invoices', supplierInvoicesRouter);

describe('Supplier Invoices API Integration Tests', () => {
  let createdInvoiceId: string;

  describe('POST /api/supplier-invoices', () => {
    it('should create a new supplier invoice', async () => {
      const invoiceData = {
        supplierId: 'supplier-123',
        purchaseOrderId: 'po-123',
        invoiceNumber: 'SUP-001',
        amount: 500.00,
        dueDate: '2025-12-31',
      };
      
      const response = await request(app)
        .post('/api/supplier-invoices')
        .send(invoiceData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.invoiceNumber).toBe('SUP-001');
      createdInvoiceId = response.body.data.id;
    });

    it('should reject invalid supplier invoice data', async () => {
      const response = await request(app)
        .post('/api/supplier-invoices')
        .send({
          // Missing required fields
          amount: 500.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/supplier-invoices', () => {
    it('should list all supplier invoices', async () => {
      const response = await request(app)
        .get('/api/supplier-invoices')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by supplier', async () => {
      const response = await request(app)
        .get('/api/supplier-invoices?supplierId=supplier-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/supplier-invoices?status=unpaid')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/supplier-invoices/:id', () => {
    it('should get a specific supplier invoice', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/supplier-invoices')
          .send({
            supplierId: 'supplier-123',
            purchaseOrderId: 'po-123',
            invoiceNumber: 'SUP-001',
            amount: 500.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/supplier-invoices/${createdInvoiceId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdInvoiceId);
    });

    it('should return 404 for non-existent invoice', async () => {
      const response = await request(app)
        .get('/api/supplier-invoices/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/supplier-invoices/:id/mark-paid', () => {
    it('should mark supplier invoice as paid', async () => {
      if (!createdInvoiceId) {
        const createResponse = await request(app)
          .post('/api/supplier-invoices')
          .send({
            supplierId: 'supplier-123',
            purchaseOrderId: 'po-123',
            invoiceNumber: 'SUP-001',
            amount: 500.00,
          });
        createdInvoiceId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/supplier-invoices/${createdInvoiceId}/mark-paid`)
        .send({ paidAmount: 500.00 })
        .expect(200);

      expect(response.body.data.status).toBe('paid');
      expect(response.body.data.paidAt).toBeDefined();
    });
  });
});

