/**
 * AI Agents API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { aiAgentsRouter } from '../../routes/ai-agents';

const app = express();
app.use(express.json());
app.use('/api/ai-agents', aiAgentsRouter);

describe('AI Agents API Integration Tests', () => {
  describe('GET /api/ai-agents', () => {
    it('should list all AI agents', async () => {
      const response = await request(app)
        .get('/api/ai-agents')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should return 401 when not authenticated', async () => {
      const response = await request(app)
        .get('/api/ai-agents')
        .expect(401);

      expect(response.body.error).toBeDefined();
    });
  });

  describe('GET /api/ai-agents/:id', () => {
    it('should get a specific AI agent', async () => {
      const response = await request(app)
        .get('/api/ai-agents/job-interpretation')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.id).toBe('job-interpretation');
    });

    it('should return 404 for non-existent agent', async () => {
      const response = await request(app)
        .get('/api/ai-agents/non-existent-agent')
        .set('Authorization', 'Bearer test-api-key')
        .expect(404);

      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PUT /api/ai-agents/:id/context', () => {
    it('should update agent context', async () => {
      const response = await request(app)
        .put('/api/ai-agents/job-interpretation/context')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          context: 'Updated context for job interpretation agent',
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('context');
      expect(response.body.message).toBe('Agent context updated successfully');
    });

    it('should reject missing context', async () => {
      const response = await request(app)
        .put('/api/ai-agents/job-interpretation/context')
        .set('Authorization', 'Bearer admin-api-key')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 403 for non-admin users', async () => {
      const response = await request(app)
        .put('/api/ai-agents/job-interpretation/context')
        .set('Authorization', 'Bearer staff-api-key')
        .send({
          context: 'Test context',
        })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/ai-agents/:id/status', () => {
    it('should get agent status', async () => {
      const response = await request(app)
        .get('/api/ai-agents/job-interpretation/status')
        .set('Authorization', 'Bearer test-api-key')
        .expect(200);

      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('configured');
    });
  });

  describe('POST /api/ai-agents/:id/test', () => {
    it('should test an agent', async () => {
      const response = await request(app)
        .post('/api/ai-agents/job-interpretation/test')
        .set('Authorization', 'Bearer admin-api-key')
        .send({
          messages: [
            { role: 'user', content: 'Test message' },
          ],
        })
        .expect(200);

      expect(response.body.data).toHaveProperty('result');
      expect(response.body.message).toBe('Agent test completed successfully');
    });

    it('should reject missing messages', async () => {
      const response = await request(app)
        .post('/api/ai-agents/job-interpretation/test')
        .set('Authorization', 'Bearer admin-api-key')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

