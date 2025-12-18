/**
 * API Keys API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { apiKeysRouter } from '../../routes/api-keys';

const app = express();
app.use(express.json());
app.use('/api/api-keys', apiKeysRouter);

describe('API Keys API Integration Tests', () => {
  let createdApiKeyId: string;
  let createdApiKey: string;

  describe('POST /api/api-keys', () => {
    it('should create a new API key', async () => {
      const keyData = {
        name: 'Test API Key',
        userId: 'user-123',
      };
      
      const response = await request(app)
        .post('/api/api-keys')
        .send(keyData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('apiKey');
      expect(response.body.data.name).toBe('Test API Key');
      createdApiKeyId = response.body.data.id;
      createdApiKey = response.body.data.apiKey;
    });

    it('should reject invalid API key data', async () => {
      const response = await request(app)
        .post('/api/api-keys')
        .send({
          // Missing required name
          userId: 'user-123',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .post('/api/api-keys')
        .send({
          name: 'Test Key',
          userId: 'invalid id',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/api-keys', () => {
    it('should list all API keys', async () => {
      const response = await request(app)
        .get('/api/api-keys')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/api-keys/:id', () => {
    it('should get a specific API key', async () => {
      if (!createdApiKeyId) {
        const createResponse = await request(app)
          .post('/api/api-keys')
          .send({ name: 'Test Key' });
        createdApiKeyId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/api-keys/${createdApiKeyId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdApiKeyId);
      // API key should not be returned after creation
      expect(response.body.data.apiKey).toBeUndefined();
    });

    it('should return 404 for non-existent API key', async () => {
      const response = await request(app)
        .get('/api/api-keys/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/api-keys/:id', () => {
    it('should update an API key', async () => {
      if (!createdApiKeyId) {
        const createResponse = await request(app)
          .post('/api/api-keys')
          .send({ name: 'Test Key' });
        createdApiKeyId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/api-keys/${createdApiKeyId}`)
        .send({
          name: 'Updated API Key Name',
          isActive: false,
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated API Key Name');
      expect(response.body.data.isActive).toBe(false);
    });
  });

  describe('DELETE /api/api-keys/:id', () => {
    it('should delete an API key', async () => {
      // Create an API key to delete
      const createResponse = await request(app)
        .post('/api/api-keys')
        .send({ name: 'Key to Delete' });
      const keyId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/api-keys/${keyId}`)
        .expect(204);
    });
  });
});

