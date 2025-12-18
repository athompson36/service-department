/**
 * Google Services API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { googleRouter } from '../../routes/google';

const app = express();
app.use(express.json());
app.use('/api/google', googleRouter);

describe('Google Services API Integration Tests', () => {
  describe('GET /api/google/auth-url', () => {
    it('should get Google OAuth URL', async () => {
      const response = await request(app)
        .get('/api/google/auth-url')
        .expect(200);

      expect(response.body.data).toHaveProperty('authUrl');
      expect(response.body.data.authUrl).toContain('accounts.google.com');
    });
  });

  describe('GET /api/google/callback', () => {
    it('should handle OAuth callback with code', async () => {
      const response = await request(app)
        .get('/api/google/callback?code=test-code')
        .expect(200);

      expect(response.body).toBeDefined();
    });

    it('should handle OAuth callback with error', async () => {
      const response = await request(app)
        .get('/api/google/callback?error=access_denied')
        .expect(400);

      expect(response.text).toContain('Authorization Failed');
    });
  });

  describe('GET /api/google/calendar-id', () => {
    it('should get primary calendar ID', async () => {
      const response = await request(app)
        .get('/api/google/calendar-id')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('calendarId');
    });
  });

  describe('POST /api/google/test/calendar', () => {
    it('should test calendar sync', async () => {
      const response = await request(app)
        .post('/api/google/test/calendar')
        .set('Authorization', 'Bearer admin-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('success');
    });
  });

  describe('POST /api/google/test/email', () => {
    it('should test Gmail send', async () => {
      const response = await request(app)
        .post('/api/google/test/email')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          to: 'test@example.com',
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('success');
    });

    it('should reject invalid email address', async () => {
      const response = await request(app)
        .post('/api/google/test/email')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          to: 'invalid-email',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

