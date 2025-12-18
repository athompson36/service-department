/**
 * Emails API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { emailsRouter } from '../../routes/emails';

const app = express();
app.use(express.json());
app.use('/api/emails', emailsRouter);

describe('Emails API Integration Tests', () => {
  let createdEmailId: string;

  describe('POST /api/emails/configure', () => {
    it('should configure email service', async () => {
      const configData = {
        provider: 'sendgrid',
        config: {
          sendgridApiKey: 'test-api-key',
        },
      };
      
      const response = await request(app)
        .post('/api/emails/configure')
        .send(configData)
        .expect(200);

      expect(response.body.message).toBe('Email service configured successfully');
      expect(response.body.configured).toBe(true);
    });

    it('should reject invalid provider', async () => {
      const response = await request(app)
        .post('/api/emails/configure')
        .send({
          provider: 'invalid-provider',
          config: {},
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/emails/status', () => {
    it('should check email service status', async () => {
      const response = await request(app)
        .get('/api/emails/status')
        .expect(200);

      expect(response.body.data).toHaveProperty('configured');
    });
  });

  describe('POST /api/emails/draft', () => {
    it('should create an email draft', async () => {
      const emailData = {
        to: 'recipient@example.com',
        from: 'sender@example.com',
        subject: 'Test Email',
        bodyHtml: '<p>Test email body</p>',
        bodyText: 'Test email body',
      };
      
      const response = await request(app)
        .post('/api/emails/draft')
        .send(emailData)
        .expect(201);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.to).toBe('recipient@example.com');
      createdEmailId = response.body.data.id;
    });

    it('should reject invalid email data', async () => {
      const response = await request(app)
        .post('/api/emails/draft')
        .send({
          // Missing required fields
          subject: 'Test Email',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid email addresses', async () => {
      const response = await request(app)
        .post('/api/emails/draft')
        .send({
          to: 'invalid-email',
          from: 'sender@example.com',
          subject: 'Test',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/emails', () => {
    it('should list all emails', async () => {
      const response = await request(app)
        .get('/api/emails')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter emails by status', async () => {
      const response = await request(app)
        .get('/api/emails?status=draft')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/emails/:id', () => {
    it('should get a specific email', async () => {
      if (!createdEmailId) {
        const createResponse = await request(app)
          .post('/api/emails/draft')
          .send({
            to: 'recipient@example.com',
            from: 'sender@example.com',
            subject: 'Test Email',
            bodyHtml: '<p>Test</p>',
          });
        createdEmailId = createResponse.body.data.id;
      }

      const response = await request(app)
        .get(`/api/emails/${createdEmailId}`)
        .expect(200);

      expect(response.body.data.id).toBe(createdEmailId);
    });

    it('should return 404 for non-existent email', async () => {
      const response = await request(app)
        .get('/api/emails/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /api/emails/:id/approve', () => {
    it('should approve an email', async () => {
      if (!createdEmailId) {
        const createResponse = await request(app)
          .post('/api/emails/draft')
          .send({
            to: 'recipient@example.com',
            from: 'sender@example.com',
            subject: 'Test Email',
            bodyHtml: '<p>Test</p>',
            requiresApproval: true,
          });
        createdEmailId = createResponse.body.data.id;
      }

      const response = await request(app)
        .post(`/api/emails/${createdEmailId}/approve`)
        .expect(200);

      expect(response.body.data.status).toBe('approved');
    });
  });
});

