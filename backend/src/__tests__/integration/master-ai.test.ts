/**
 * Master AI API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { masterAIRouter } from '../../routes/master-ai';

const app = express();
app.use(express.json());
app.use('/api/master-ai', masterAIRouter);

describe('Master AI API Integration Tests', () => {
  describe('GET /api/master-ai/test', () => {
    it('should return test response', async () => {
      const response = await request(app)
        .get('/api/master-ai/test')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Master AI router is working');
    });
  });

  describe('GET /api/master-ai/health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/master-ai/health')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.status).toBe('ok');
      expect(response.body.routes).toBeInstanceOf(Array);
    });
  });

  describe('POST /api/master-ai/chat', () => {
    it('should process chat message', async () => {
      const response = await request(app)
        .post('/api/master-ai/chat')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          messages: [
            { role: 'user', content: 'What jobs are scheduled for today?' },
          ],
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('response');
    });

    it('should reject missing messages', async () => {
      const response = await request(app)
        .post('/api/master-ai/chat')
        .set('Authorization', 'Bearer test-api-key')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject empty messages array', async () => {
      const response = await request(app)
        .post('/api/master-ai/chat')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          messages: [],
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject messages without role and content', async () => {
      const response = await request(app)
        .post('/api/master-ai/chat')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          messages: [
            { content: 'Test message' }, // Missing role
          ],
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/master-ai/execute-command', () => {
    it('should execute agent command', async () => {
      const response = await request(app)
        .post('/api/master-ai/execute-command')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          agentId: 'job-interpretation',
          command: 'Analyze this job description',
          messages: [
            { role: 'user', content: 'Test job description' },
          ],
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should reject missing agentId', async () => {
      const response = await request(app)
        .post('/api/master-ai/execute-command')
        .set('Authorization', 'Bearer test-api-key')
        .send({
          command: 'Test command',
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

