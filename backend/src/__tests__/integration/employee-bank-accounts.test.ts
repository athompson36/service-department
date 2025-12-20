/**
 * Employee Bank Accounts Integration Tests
 * Tests bank account management for employees
 */

import request from 'supertest';
import express from 'express';
import employeeBankAccountsRouter from '../../routes/employee-bank-accounts';
import prisma from '../../lib/prisma';

const app = express();
app.use(express.json());
app.use('/api/v1/employee-bank-accounts', employeeBankAccountsRouter);

describe('Employee Bank Accounts API Integration Tests', () => {
  let testUserId: string;
  let testBankAccountId: string;
  let testApiKey: string;

  beforeAll(async () => {
    // Create a test user for bank account tests
    const testUser = await prisma.user.create({
      data: {
        name: 'Test Bank User',
        email: `test-bank-${Date.now()}@example.com`,
        username: `test-bank-${Date.now()}`,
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
        name: 'Test Bank Key',
        isActive: true,
      },
    });
    testApiKey = apiKey.key;
  });

  afterAll(async () => {
    // Cleanup test data
    if (testBankAccountId) {
      await prisma.employeeBankAccount.delete({
        where: { id: testBankAccountId },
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

  describe('POST /api/v1/employee-bank-accounts', () => {
    it('should create a new bank account', async () => {
      const response = await request(app)
        .post('/api/v1/employee-bank-accounts')
        .set('Authorization', `Bearer ${testApiKey}`)
        .send({
          userId: testUserId,
          accountType: 'checking',
          routingNumber: '123456789',
          accountNumber: '987654321',
          accountName: 'Test Account',
          bankName: 'Test Bank',
          isPrimary: true,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.accountType).toBe('checking');
      expect(response.body.accountName).toBe('Test Account');
      expect(response.body.isPrimary).toBe(true);
      // Account number should be masked (last 4 only)
      expect(response.body.accountNumber).not.toBe('987654321');
      expect(response.body.accountNumber).toMatch(/\*\*\*\*\d{4}/);

      testBankAccountId = response.body.id;
    });

    it('should reject invalid account type', async () => {
      const response = await request(app)
        .post('/api/v1/employee-bank-accounts')
        .set('Authorization', `Bearer ${testApiKey}`)
        .send({
          userId: testUserId,
          accountType: 'invalid',
          routingNumber: '123456789',
          accountNumber: '987654321',
          accountName: 'Test Account',
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/employee-bank-accounts')
        .send({
          userId: testUserId,
          accountType: 'checking',
          routingNumber: '123456789',
          accountNumber: '987654321',
          accountName: 'Test Account',
        })
        .expect(401);
    });
  });

  describe('GET /api/v1/employee-bank-accounts', () => {
    it('should list bank accounts', async () => {
      const response = await request(app)
        .get('/api/v1/employee-bank-accounts')
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should filter by user ID', async () => {
      const response = await request(app)
        .get(`/api/v1/employee-bank-accounts?userId=${testUserId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(response.body.every((account: any) => account.userId === testUserId)).toBe(true);
    });
  });

  describe('GET /api/v1/employee-bank-accounts/:id', () => {
    it('should get bank account details', async () => {
      if (!testBankAccountId) {
        const createResponse = await request(app)
          .post('/api/v1/employee-bank-accounts')
          .set('Authorization', `Bearer ${testApiKey}`)
          .send({
            userId: testUserId,
            accountType: 'checking',
            routingNumber: '123456789',
            accountNumber: '987654321',
            accountName: 'Test Account',
          });
        testBankAccountId = createResponse.body.id;
      }

      const response = await request(app)
        .get(`/api/v1/employee-bank-accounts/${testBankAccountId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('id', testBankAccountId);
      expect(response.body).toHaveProperty('accountType');
      // Account number should be masked
      expect(response.body.accountNumber).toMatch(/\*\*\*\*\d{4}/);
    });

    it('should return 404 for non-existent bank account', async () => {
      await request(app)
        .get('/api/v1/employee-bank-accounts/non-existent-id')
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(404);
    });
  });

  describe('PUT /api/v1/employee-bank-accounts/:id', () => {
    it('should update bank account', async () => {
      if (!testBankAccountId) {
        const createResponse = await request(app)
          .post('/api/v1/employee-bank-accounts')
          .set('Authorization', `Bearer ${testApiKey}`)
          .send({
            userId: testUserId,
            accountType: 'checking',
            routingNumber: '123456789',
            accountNumber: '987654321',
            accountName: 'Test Account',
          });
        testBankAccountId = createResponse.body.id;
      }

      const response = await request(app)
        .put(`/api/v1/employee-bank-accounts/${testBankAccountId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .send({
          bankName: 'Updated Bank Name',
          isPrimary: false,
        })
        .expect(200);

      expect(response.body.bankName).toBe('Updated Bank Name');
      expect(response.body.isPrimary).toBe(false);
    });
  });

  describe('DELETE /api/v1/employee-bank-accounts/:id', () => {
    it('should delete bank account', async () => {
      // Create a bank account to delete
      const createResponse = await request(app)
        .post('/api/v1/employee-bank-accounts')
        .set('Authorization', `Bearer ${testApiKey}`)
        .send({
          userId: testUserId,
          accountType: 'savings',
          routingNumber: '987654321',
          accountNumber: '123456789',
          accountName: 'Delete Test Account',
        });

      const deleteId = createResponse.body.id;

      await request(app)
        .delete(`/api/v1/employee-bank-accounts/${deleteId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      // Verify it's deleted
      await request(app)
        .get(`/api/v1/employee-bank-accounts/${deleteId}`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(404);
    });
  });

  describe('GET /api/v1/employees/:id/bank-accounts', () => {
    it('should get employee bank accounts', async () => {
      const response = await request(app)
        .get(`/api/v1/employees/${testUserId}/bank-accounts`)
        .set('Authorization', `Bearer ${testApiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.every((account: any) => account.userId === testUserId)).toBe(true);
    });
  });
});

