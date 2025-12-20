/**
 * Payroll Integration Tests
 * Tests the complete payroll workflow from creation to payment processing
 */

import request from 'supertest';
import express from 'express';
import payrollRouter from '../../routes/payroll';
import prisma from '../../lib/prisma';

const app = express();
app.use(express.json());
app.use('/api/v1/payroll', payrollRouter);

describe('Payroll API Integration Tests', () => {
  let testPayrollRunId: string;
  let testUserId: string;
  let testApiKey: string;

  beforeAll(async () => {
    // Create a test user for payroll tests
    const testUser = await prisma.user.create({
      data: {
        name: 'Test Payroll User',
        email: `test-payroll-${Date.now()}@example.com`,
        username: `test-payroll-${Date.now()}`,
        role: 'staff',
        isActive: true,
      },
    });
    testUserId = testUser.id;

    // Create a test API key
    const apiKey = await prisma.apiKey.create({
      data: {
        userId: testUser.id,
        key: `test-key-${Date.now()}`,
        name: 'Test Payroll Key',
        isActive: true,
      },
    });
    testApiKey = apiKey.key;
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
    if (testUserId) {
      await prisma.apiKey.deleteMany({
        where: { userId: testUserId },
      });
      await prisma.user.delete({
        where: { id: testUserId },
      });
    }
  });

  describe('POST /api/v1/payroll/runs', () => {
    it('should create a new payroll run', async () => {
      const periodStart = new Date('2024-01-01');
      const periodEnd = new Date('2024-01-15');
      const payDate = new Date('2024-01-20');

      const response = await request(app)
        .post('/api/v1/payroll/runs')
        .set('Authorization', `Bearer ${testApiKey}`)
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
        .set('Authorization', `Bearer ${testApiKey}`)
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
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter payroll runs by status', async () => {
      const response = await request(app)
        .get('/api/v1/payroll/runs?status=draft')
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(response.body.data.every((run: any) => run.status === 'draft')).toBe(true);
    });

    it('should paginate payroll runs', async () => {
      const response = await request(app)
        .get('/api/v1/payroll/runs?limit=10&offset=0')
        .set('Authorization', `Bearer ${testApiKey}`)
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
          .set('Authorization', `Bearer ${testApiKey}`)
          .send({
            periodStart: new Date('2024-01-01').toISOString(),
            periodEnd: new Date('2024-01-15').toISOString(),
            payDate: new Date('2024-01-20').toISOString(),
          });
        testPayrollRunId = createResponse.body.id;
      }

      const response = await request(app)
        .get(`/api/v1/payroll/runs/${testPayrollRunId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('id', testPayrollRunId);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('entries');
    });

    it('should return 404 for non-existent payroll run', async () => {
      await request(app)
        .get('/api/v1/payroll/runs/non-existent-id')
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(404);
    });
  });

  describe('POST /api/v1/payroll/runs/:id/approve', () => {
    it('should approve a payroll run', async () => {
      if (!testPayrollRunId) {
        const createResponse = await request(app)
          .post('/api/v1/payroll/runs')
          .set('Authorization', `Bearer ${testApiKey}`)
          .send({
            periodStart: new Date('2024-01-01').toISOString(),
            periodEnd: new Date('2024-01-15').toISOString(),
            payDate: new Date('2024-01-20').toISOString(),
          });
        testPayrollRunId = createResponse.body.id;
      }

      const response = await request(app)
        .post(`/api/v1/payroll/runs/${testPayrollRunId}/approve`)
        .set('Authorization', `Bearer ${testApiKey}`)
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
        .set('Authorization', `Bearer ${testApiKey}`)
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
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });
});

