/**
 * Payroll Integration Tests
 * Tests the complete payroll workflow from creation to payment processing
 */

import request from 'supertest';
import { Express } from 'express';
import prisma from '../../lib/prisma';
import { createTestApp } from '../setup';
import { createTestUser, createTestApiKey } from '../utils/testHelpers';

describe('Payroll API Integration Tests', () => {
  let app: Express;
  let apiKey: string;
  let testUserId: string;
  let testPayrollRunId: string;

  beforeAll(async () => {
    app = createTestApp();
    
    // Create test user and API key
    const user = await createTestUser();
    testUserId = user.id;
    const key = await createTestApiKey(user.id);
    apiKey = key.key;
  });

  afterAll(async () => {
    // Cleanup test data
    if (testPayrollRunId) {
      await prisma.payrollEntry.deleteMany({
        where: { payrollRunId: testPayrollRunId },
      });
      await prisma.payrollRun.delete({
        where: { id: testPayrollRunId },
      });
    }
    await prisma.user.deleteMany({
      where: { email: { contains: 'test-payroll' } },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/v1/payroll/runs', () => {
    it('should create a new payroll run', async () => {
      const periodStart = new Date('2024-01-01');
      const periodEnd = new Date('2024-01-15');
      const payDate = new Date('2024-01-20');

      const response = await request(app)
        .post('/api/v1/payroll/runs')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
          payDate: payDate.toISOString(),
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe('draft');
      expect(response.body.periodStart).toBe(periodStart.toISOString());
      expect(response.body.periodEnd).toBe(periodEnd.toISOString());
      expect(response.body.payDate).toBe(payDate.toISOString());

      testPayrollRunId = response.body.id;
    });

    it('should reject invalid date ranges', async () => {
      const response = await request(app)
        .post('/api/v1/payroll/runs')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          periodStart: new Date('2024-01-15').toISOString(),
          periodEnd: new Date('2024-01-01').toISOString(), // End before start
          payDate: new Date('2024-01-20').toISOString(),
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/payroll/runs')
        .send({
          periodStart: new Date('2024-01-01').toISOString(),
          periodEnd: new Date('2024-01-15').toISOString(),
          payDate: new Date('2024-01-20').toISOString(),
        })
        .expect(401);
    });
  });

  describe('GET /api/v1/payroll/runs', () => {
    it('should list payroll runs', async () => {
      const response = await request(app)
        .get('/api/v1/payroll/runs')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter payroll runs by status', async () => {
      const response = await request(app)
        .get('/api/v1/payroll/runs?status=draft')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body.data.every((run: any) => run.status === 'draft')).toBe(true);
    });

    it('should paginate payroll runs', async () => {
      const response = await request(app)
        .get('/api/v1/payroll/runs?limit=10&offset=0')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body.pagination).toHaveProperty('limit', 10);
      expect(response.body.pagination).toHaveProperty('offset', 0);
    });
  });

  describe('GET /api/v1/payroll/runs/:id', () => {
    it('should get payroll run details', async () => {
      if (!testPayrollRunId) {
        // Create a test payroll run first
        const createResponse = await request(app)
          .post('/api/v1/payroll/runs')
          .set('Authorization', `Bearer ${apiKey}`)
          .send({
            periodStart: new Date('2024-01-01').toISOString(),
            periodEnd: new Date('2024-01-15').toISOString(),
            payDate: new Date('2024-01-20').toISOString(),
          });
        testPayrollRunId = createResponse.body.id;
      }

      const response = await request(app)
        .get(`/api/v1/payroll/runs/${testPayrollRunId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('id', testPayrollRunId);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('entries');
    });

    it('should return 404 for non-existent payroll run', async () => {
      await request(app)
        .get('/api/v1/payroll/runs/non-existent-id')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(404);
    });
  });

  describe('POST /api/v1/payroll/runs/:id/approve', () => {
    it('should approve a payroll run', async () => {
      if (!testPayrollRunId) {
        const createResponse = await request(app)
          .post('/api/v1/payroll/runs')
          .set('Authorization', `Bearer ${apiKey}`)
          .send({
            periodStart: new Date('2024-01-01').toISOString(),
            periodEnd: new Date('2024-01-15').toISOString(),
            payDate: new Date('2024-01-20').toISOString(),
          });
        testPayrollRunId = createResponse.body.id;
      }

      const response = await request(app)
        .post(`/api/v1/payroll/runs/${testPayrollRunId}/approve`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body.status).toBe('approved');
      expect(response.body).toHaveProperty('approvedAt');
      expect(response.body).toHaveProperty('approvedBy');
    });
  });

  describe('POST /api/v1/payroll/calculate', () => {
    it('should calculate payroll preview', async () => {
      const response = await request(app)
        .post('/api/v1/payroll/calculate')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          periodStart: new Date('2024-01-01').toISOString(),
          periodEnd: new Date('2024-01-15').toISOString(),
          payDate: new Date('2024-01-20').toISOString(),
          userId: testUserId,
        })
        .expect(200);

      expect(response.body).toHaveProperty('regularHours');
      expect(response.body).toHaveProperty('grossPay');
      expect(response.body).toHaveProperty('totalTaxes');
      expect(response.body).toHaveProperty('netPay');
    });
  });

  describe('GET /api/v1/payroll/employees/:userId/history', () => {
    it('should get employee payroll history', async () => {
      const response = await request(app)
        .get(`/api/v1/payroll/employees/${testUserId}/history`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});

