/**
 * Legal Aid API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { legalAidRouter } from '../../routes/legal-aid';

const app = express();
app.use(express.json());
app.use('/api/legal-aid', legalAidRouter);

describe('Legal Aid API Integration Tests', () => {
  describe('POST /api/legal-aid/review-contract', () => {
    it('should review a contract', async () => {
      const response = await request(app)
        .post('/api/legal-aid/review-contract')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          contractText: 'This is a test contract...',
          contractType: 'service agreement',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data).toHaveProperty('risks');
    });

    it('should reject missing contract text', async () => {
      const response = await request(app)
        .post('/api/legal-aid/review-contract')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          contractType: 'service agreement',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .post('/api/legal-aid/review-contract')
        .set('Authorization', 'Bearer staff-api-key')
        .send({
          contractText: 'Test contract',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /api/legal-aid/answer-question', () => {
    it('should answer a legal question', async () => {
      const response = await request(app)
        .post('/api/legal-aid/answer-question')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          question: 'What are the requirements for electrical contractor licensing?',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('answer');
    });

    it('should reject missing question', async () => {
      const response = await request(app)
        .post('/api/legal-aid/answer-question')
        .set('Authorization', 'Bearer admin-api-key')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/legal-aid/identify-risks', () => {
    it('should identify legal risks', async () => {
      const response = await request(app)
        .post('/api/legal-aid/identify-risks')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          contracts: 10,
          employees: 5,
          customers: 20,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('risks');
    });
  });
});

