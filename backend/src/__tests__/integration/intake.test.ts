/**
 * Intake API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { intakeRouter } from '../../routes/intake';

const app = express();
app.use(express.json());
app.use('/api/intake', intakeRouter);

describe('Intake API Integration Tests', () => {
  describe('POST /api/intake/submit', () => {
    it('should submit intake form data', async () => {
      const intakeData = {
        token: 'test-token-123',
        customerName: 'Test Customer',
        customerPhone: '555-1234',
        customerEmail: 'customer@example.com',
        jobSiteAddress: '123 Main St',
        jobSiteCity: 'City',
        jobSiteState: 'CA',
        jobSiteZip: '12345',
        billingAddress: '456 Billing St',
        billingCity: 'City',
        billingState: 'CA',
        billingZip: '12345',
        notes: 'Test job notes',
      };
      
      const response = await request(app)
        .post('/api/intake/submit')
        .send(intakeData)
        .expect(201);

      expect(response.body.data).toHaveProperty('jobId');
      expect(response.body.data).toHaveProperty('customerId');
    });

    it('should reject invalid intake data', async () => {
      const response = await request(app)
        .post('/api/intake/submit')
        .send({
          // Missing required fields
          customerName: 'Test Customer',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid email format', async () => {
      const response = await request(app)
        .post('/api/intake/submit')
        .send({
          token: 'test-token',
          customerName: 'Test Customer',
          customerEmail: 'invalid-email',
          jobSiteAddress: '123 Main St',
          jobSiteCity: 'City',
          jobSiteState: 'CA',
          jobSiteZip: '12345',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/intake/:token', () => {
    it('should get intake form by token', async () => {
      const response = await request(app)
        .get('/api/intake/test-token-123')
        .expect(200);

      expect(response.body.data).toHaveProperty('token');
    });

    it('should return 404 for invalid token', async () => {
      const response = await request(app)
        .get('/api/intake/invalid-token')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/intake/generate-link', () => {
    it('should generate intake link', async () => {
      const response = await request(app)
        .post('/api/intake/generate-link')
        .send({
          customerId: 'customer-123',
          customerName: 'Test Customer',
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('token');
      expect(response.body.data).toHaveProperty('link');
    });

    it('should reject missing customer ID', async () => {
      const response = await request(app)
        .post('/api/intake/generate-link')
        .send({
          customerName: 'Test Customer',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

