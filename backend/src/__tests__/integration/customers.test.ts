/**
 * Customer API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { customersRouter } from '../../routes/customers';

const app = express();
app.use(express.json());
app.use('/api/customers', customersRouter);

describe('Customer API Integration Tests', () => {
  let createdCustomerId: string;

  describe('POST /api/customers', () => {
    it('should create a new customer', async () => {
      const response = await request(app)
        .post('/api/customers')
        .send({
          name: 'Test Customer',
          phone: '555-1234',
          primaryEmail: 'test@example.com',
        })
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.name).toBe('Test Customer');
      createdCustomerId = response.body.data.id;
    });

    it('should reject invalid customer data', async () => {
      const response = await request(app)
        .post('/api/customers')
        .send({
          // Missing required name field
          phone: '555-1234',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/customers', () => {
    it('should list all customers', async () => {
      const response = await request(app)
        .get('/api/customers')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/customers/:id', () => {
    it('should get a specific customer', async () => {
      if (!createdCustomerId) {
        // Create a customer first if needed
        const createResponse = await request(app)
          .post('/api/customers')
          .send({ name: 'Test Customer' });
        createdCustomerId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/customers/${createdCustomerId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdCustomerId);
    });

    it('should return 404 for non-existent customer', async () => {
      const response = await request(app)
        .get('/api/customers/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/customers/:id', () => {
    it('should update a customer', async () => {
      if (!createdCustomerId) {
        const createResponse = await request(app)
          .post('/api/customers')
          .send({ name: 'Test Customer' });
        createdCustomerId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/customers/${createdCustomerId}`)
        .send({
          name: 'Updated Customer Name',
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated Customer Name');
    });
  });

  describe('DELETE /api/customers/:id', () => {
    it('should delete a customer', async () => {
      // Create a customer to delete
      const createResponse = await request(app)
        .post('/api/customers')
        .send({ name: 'Customer to Delete' });
      const customerId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/customers/${customerId}`)
        .expect(204);
    });
  });
});










