/**
 * Billing Profiles API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { billingProfilesRouter } from '../../routes/billing-profiles';
import { createMockCustomer } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/billing-profiles', billingProfilesRouter);

describe('Billing Profiles API Integration Tests', () => {
  let createdProfileId: string;

  describe('POST /api/billing-profiles', () => {
    it('should create a new billing profile', async () => {
      const profileData = {
        customerId: 'customer-123',
        billingName: 'Test Billing Name',
        billingEmail: 'billing@example.com',
        billingAddress: '123 Main St',
        billingCity: 'City',
        billingState: 'CA',
        billingZipCode: '12345',
      };
      
      const response = await request(app)
        .post('/api/billing-profiles')
        .send(profileData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.billingName).toBe(profileData.billingName);
      createdProfileId = response.body.data.id;
    });

    it('should reject invalid billing profile data', async () => {
      const response = await request(app)
        .post('/api/billing-profiles')
        .send({
          // Missing required customerId
          billingName: 'Test',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/billing-profiles', () => {
    it('should list all billing profiles', async () => {
      const response = await request(app)
        .get('/api/billing-profiles')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by customerId', async () => {
      const response = await request(app)
        .get('/api/billing-profiles?customerId=customer-123')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/billing-profiles/:id', () => {
    it('should get a specific billing profile', async () => {
      if (!createdProfileId) {
        const createResponse = await request(app)
          .post('/api/billing-profiles')
          .send({
            customerId: 'customer-123',
            billingName: 'Test Profile',
            billingEmail: 'test@example.com',
          });
        createdProfileId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/billing-profiles/${createdProfileId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdProfileId);
    });

    it('should return 404 for non-existent profile', async () => {
      const response = await request(app)
        .get('/api/billing-profiles/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/billing-profiles/:id', () => {
    it('should update a billing profile', async () => {
      if (!createdProfileId) {
        const createResponse = await request(app)
          .post('/api/billing-profiles')
          .send({
            customerId: 'customer-123',
            billingName: 'Test Profile',
            billingEmail: 'test@example.com',
          });
        createdProfileId = createResponse.body.data.id;
      }

      const response = await request(app)
        .put(`/api/billing-profiles/${createdProfileId}`)
        .send({
          billingName: 'Updated Billing Name',
          billingEmail: 'updated@example.com',
        })
        .expect(200);

      expect(response.body.data.billingName).toBe('Updated Billing Name');
    });
  });
});

