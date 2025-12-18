/**
 * Suppliers API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { suppliersRouter } from '../../routes/suppliers';
import { createMockSupplier } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/suppliers', suppliersRouter);

describe('Suppliers API Integration Tests', () => {
  let createdSupplierId: string;

  describe('POST /api/suppliers', () => {
    it('should create a new supplier', async () => {
      const supplierData = createMockSupplier();
      
      const response = await request(app)
        .post('/api/suppliers')
        .send(supplierData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe(supplierData.name);
      createdSupplierId = response.body.data.id;
    });

    it('should reject invalid supplier data', async () => {
      const response = await request(app)
        .post('/api/suppliers')
        .send({
          // Missing required name field
          contactEmail: 'test@example.com',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/suppliers', () => {
    it('should list all suppliers', async () => {
      const response = await request(app)
        .get('/api/suppliers')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should search suppliers by name', async () => {
      const response = await request(app)
        .get('/api/suppliers?search=test')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/suppliers/:id', () => {
    it('should get a specific supplier', async () => {
      if (!createdSupplierId) {
        const createResponse = await request(app)
          .post('/api/suppliers')
          .send(createMockSupplier());
        createdSupplierId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/suppliers/${createdSupplierId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdSupplierId);
    });

    it('should return 404 for non-existent supplier', async () => {
      const response = await request(app)
        .get('/api/suppliers/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/suppliers/:id', () => {
    it('should update a supplier', async () => {
      if (!createdSupplierId) {
        const createResponse = await request(app)
          .post('/api/suppliers')
          .send(createMockSupplier());
        createdSupplierId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/suppliers/${createdSupplierId}`)
        .send({
          name: 'Updated Supplier Name',
          contactEmail: 'updated@example.com',
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated Supplier Name');
    });
  });

  describe('DELETE /api/suppliers/:id', () => {
    it('should delete a supplier', async () => {
      // Create a supplier to delete
      const createResponse = await request(app)
        .post('/api/suppliers')
        .send(createMockSupplier());
      const supplierId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/suppliers/${supplierId}`)
        .expect(204);
    });
  });
});

