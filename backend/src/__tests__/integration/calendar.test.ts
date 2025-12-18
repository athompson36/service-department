/**
 * Calendar API Integration Tests
 */

import request from 'supertest';
import express from 'express';
import { calendarRouter } from '../../routes/calendar';

const app = express();
app.use(express.json());
app.use('/api/calendar', calendarRouter);

describe('Calendar API Integration Tests', () => {
  describe('GET /api/calendar/events', () => {
    it('should get calendar events for date range', async () => {
      const response = await request(app)
        .get('/api/calendar/events?startDate=2025-12-20&endDate=2025-12-27')
        .expect(200);

      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should reject missing date parameters', async () => {
      const response = await request(app)
        .get('/api/calendar/events')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/calendar/day', () => {
    it('should get calendar day view', async () => {
      const response = await request(app)
        .get('/api/calendar/day?date=2025-12-20')
        .expect(200);

      expect(response.body.data).toHaveProperty('date');
      expect(response.body.data).toHaveProperty('events');
    });

    it('should reject missing date parameter', async () => {
      const response = await request(app)
        .get('/api/calendar/day')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/calendar/week', () => {
    it('should get calendar week view', async () => {
      const response = await request(app)
        .get('/api/calendar/week?startDate=2025-12-20')
        .expect(200);

      expect(response.body.data).toHaveProperty('startDate');
      expect(response.body.data).toHaveProperty('days');
      expect(response.body.data.days).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/calendar/month', () => {
    it('should get calendar month view', async () => {
      const response = await request(app)
        .get('/api/calendar/month?year=2025&month=11')
        .expect(200);

      expect(response.body.data).toHaveProperty('year', 2025);
      expect(response.body.data).toHaveProperty('month', 11);
      expect(response.body.data).toHaveProperty('weeks');
    });

    it('should reject invalid month', async () => {
      const response = await request(app)
        .get('/api/calendar/month?year=2025&month=12')
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});

