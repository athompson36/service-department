/**
 * Scheduling API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { schedulingRouter } from '../../routes/scheduling';

const app = express();
app.use(express.json());
app.use('/api/scheduling', schedulingRouter);

describe('Scheduling API Integration Tests', () => {
  describe('POST /api/scheduling/schedule', () => {
    it('should schedule a job', async () => {
      const scheduleData = {
        jobId: 'job-123',
        scheduledFor: '2025-12-20T10:00:00Z',
        duration: 120,
      };
      
      const response = await request(app)
        .post('/api/scheduling/schedule')
        .send(scheduleData)
        .expect(200);

      expect(response.body.data).toHaveProperty('jobId', 'job-123');
      expect(response.body.data.scheduledFor).toBeDefined();
    });

    it('should reject invalid schedule data', async () => {
      const response = await request(app)
        .post('/api/scheduling/schedule')
        .send({
          // Missing required jobId
          scheduledFor: '2025-12-20T10:00:00Z',
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/scheduling/unschedule', () => {
    it('should unschedule a job', async () => {
      const response = await request(app)
        .post('/api/scheduling/unschedule')
        .send({ jobId: 'job-123' })
        .expect(200);

      expect(response.body.data).toHaveProperty('jobId', 'job-123');
    });

    it('should reject missing jobId', async () => {
      const response = await request(app)
        .post('/api/scheduling/unschedule')
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/scheduling/conflicts', () => {
    it('should check for scheduling conflicts', async () => {
      const response = await request(app)
        .get('/api/scheduling/conflicts?jobId=job-123&scheduledFor=2025-12-20T10:00:00Z&duration=120')
        .expect(200);

      expect(response.body.data).toHaveProperty('hasConflict');
      expect(response.body.data).toHaveProperty('conflicts');
    });

    it('should reject missing parameters', async () => {
      const response = await request(app)
        .get('/api/scheduling/conflicts')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/scheduling/upcoming', () => {
    it('should get upcoming scheduled jobs', async () => {
      const response = await request(app)
        .get('/api/scheduling/upcoming')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should filter by date range', async () => {
      const response = await request(app)
        .get('/api/scheduling/upcoming?startDate=2025-12-20&endDate=2025-12-27')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });
  });
});

