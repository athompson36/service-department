/**
 * Supplier Parts API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { supplierPartsRouter } from '../../routes/supplier-parts';

const app = express();
app.use(express.json());
app.use('/api/supplier-parts', supplierPartsRouter);

describe('Supplier Parts API Integration Tests', () => {
  let createdSupplierPartId: string;

  describe('POST /api/supplier-parts', () => {
    it('should create a new supplier part', async () => {
      const supplierPartData = {
        supplierId: 'supplier-123',
        partId: 'part-123',
        supplierPartNumber: 'SUP-001',
        cost: 10.00,
        minimumOrderQuantity: 10,
      };
      
      const response = await request(app)
        .post('/api/supplier-parts')
        .send(supplierPartData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.supplierPartNumber).toBe('SUP-001');
      createdSupplierPartId = response.body.data.id;
    });

    it('should reject invalid supplier part data', async () => {
      const response = await request(app)
        .post('/api/supplier-parts')
        .send({
          // Missing required fields
          cost: 10.00,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/supplier-parts', () => {
    it('should list all supplier parts', async () => {
      const response = await request(app)
        .get('/api/supplier-parts')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by supplier', async () => {
      const response = await request(app)
        .get('/api/supplier-parts?supplierId=supplier-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by part', async () => {
      const response = await request(app)
        .get('/api/supplier-parts?partId=part-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/supplier-parts/:id', () => {
    it('should get a specific supplier part', async () => {
      if (!createdSupplierPartId) {
        const createResponse = await request(app)
          .post('/api/supplier-parts')
          .send({
            supplierId: 'supplier-123',
            partId: 'part-123',
            supplierPartNumber: 'SUP-001',
            cost: 10.00,
          });
        createdSupplierPartId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/supplier-parts/${createdSupplierPartId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdSupplierPartId);
    });

    it('should return 404 for non-existent supplier part', async () => {
      const response = await request(app)
        .get('/api/supplier-parts/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/supplier-parts/:id', () => {
    it('should update a supplier part', async () => {
      if (!createdSupplierPartId) {
        const createResponse = await request(app)
          .post('/api/supplier-parts')
          .send({
            supplierId: 'supplier-123',
            partId: 'part-123',
            supplierPartNumber: 'SUP-001',
            cost: 10.00,
          });
        createdSupplierPartId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/supplier-parts/${createdSupplierPartId}`)
        .send({
          cost: 15.00,
          minimumOrderQuantity: 20,
        })
        .expect(200);

      expect(response.body.data.cost).toBe(15.00);
    });
  });
});

