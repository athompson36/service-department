/**
 * Users API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { usersRouter } from '../../routes/users';

const app = express();
app.use(express.json());
app.use('/api/users', usersRouter);

describe('Users API Integration Tests', () => {
  describe('GET /api/users/me', () => {
    it('should get current user profile', async () => {
      // Note: In real tests, you'd need to authenticate first
      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('email');
      expect(response.body.data).toHaveProperty('name');
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/users/me')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('PUT /api/users/me', () => {
    it('should update current user profile', async () => {
      const response = await request(app)
        .put('/api/users/me')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          name: 'Updated Name',
          phone: '555-1234',
        })
        .expect(200);

      expect(response.body.data.name).toBe('Updated Name');
    });

    it('should reject invalid email format', async () => {
      const response = await request(app)
        .put('/api/users/me')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          email: 'invalid-email',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

