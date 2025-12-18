/**
 * Parts API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { partsRouter } from '../../routes/parts';
import { createMockPart } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/parts', partsRouter);

describe('Parts API Integration Tests', () => {
  let createdPartId: string;

  describe('POST /api/parts', () => {
    it('should create a new part', async () => {
      const partData = createMockPart();
      
      const response = await request(app)
        .post('/api/parts')
        .send(partData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe(partData.name);
      createdPartId = response.body.data.id;
    });

    it('should reject invalid part data', async () => {
      const response = await request(app)
        .post('/api/parts')
        .send({
          // Missing required name and category
          cost: 10.00,
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/parts', () => {
    it('should list all parts', async () => {
      const response = await request(app)
        .get('/api/parts')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter parts by category', async () => {
      const response = await request(app)
        .get('/api/parts?category=Electrical')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should search parts by name', async () => {
      const response = await request(app)
        .get('/api/parts?search=wire')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/parts/:id', () => {
    it('should get a specific part', async () => {
      if (!createdPartId) {
        const createResponse = await request(app)
          .post('/api/parts')
          .send(createMockPart());
        createdPartId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/parts/${createdPartId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdPartId);
    });

    it('should return 404 for non-existent part', async () => {
      const response = await request(app)
        .get('/api/parts/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/parts/:id', () => {
    it('should update a part', async () => {
      if (!createdPartId) {
        const createResponse = await request(app)
          .post('/api/parts')
          .send(createMockPart());
        createdPartId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/parts/${createdPartId}`)
        .send({
          name: 'Updated Part Name',
          price: 20.00,
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated Part Name');
      expect(response.body.data.price).toBe(20.00);
    });
  });

  describe('DELETE /api/parts/:id', () => {
    it('should delete a part', async () => {
      // Create a part to delete
      const createResponse = await request(app)
        .post('/api/parts')
        .send(createMockPart());
      const partId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/parts/${partId}`)
        .expect(204);
    });
  });
});

