/**
 * Job API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { jobsRouter } from '../../routes/jobs';
import { createMockJob, createMockCustomer } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/jobs', jobsRouter);

describe('Job API Integration Tests', () => {
  let createdJobId: string;
  let createdCustomerId: string;

  describe('POST /api/jobs', () => {
    it('should create a new job', async () => {
      // First create a customer
      const customerData = createMockCustomer();
      // Note: In real tests, you'd need to mock Prisma or use a test database
      
      const response = await request(app)
        .post('/api/jobs')
        .send({
          customerId: 'customer-123',
          description: 'Test job description',
          status: 'lead',
        })
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.description).toBe('Test job description');
      createdJobId = response.body.data.id;
    });

    it('should reject invalid job data', async () => {
      const response = await request(app)
        .post('/api/jobs')
        .send({
          // Missing required customerId
          description: 'Test job',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/jobs', () => {
    it('should list all jobs', async () => {
      const response = await request(app)
        .get('/api/jobs')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter jobs by status', async () => {
      const response = await request(app)
        .get('/api/jobs?status=lead')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/jobs/:id', () => {
    it('should get a specific job', async () => {
      if (!createdJobId) {
        // Create a job first if needed
        const createResponse = await request(app)
          .post('/api/jobs')
          .send({
            customerId: 'customer-123',
            description: 'Test job',
            status: 'lead',
          });
        createdJobId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/jobs/${createdJobId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdJobId);
    });

    it('should return 404 for non-existent job', async () => {
      const response = await request(app)
        .get('/api/jobs/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/jobs/:id', () => {
    it('should update a job', async () => {
      if (!createdJobId) {
        const createResponse = await request(app)
          .post('/api/jobs')
          .send({
            customerId: 'customer-123',
            description: 'Test job',
            status: 'lead',
          });
        createdJobId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/jobs/${createdJobId}`)
        .send({
          description: 'Updated job description',
        })
        .expect(200);

      expect(response.body.data.description).toBe('Updated job description');
    });
  });

  describe('DELETE /api/jobs/:id', () => {
    it('should delete a job', async () => {
      // Create a job to delete
      const createResponse = await request(app)
        .post('/api/jobs')
        .send({
          customerId: 'customer-123',
          description: 'Job to Delete',
          status: 'lead',
        });
      const jobId = createResponse.body.data.id;

      await request(app)
        .delete(`/api/jobs/${jobId}`)
        .expect(204);
    });
  });
});

