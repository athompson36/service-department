/**
 * Employee Bank Accounts Integration Tests
 * Tests bank account management for employees
 */

import request from 'supertest';
import { Express } from 'express';
import prisma from '../../lib/prisma';
import { createTestApp } from '../setup';
import { createTestUser, createTestApiKey } from '../utils/testHelpers';

describe('Employee Bank Accounts API Integration Tests', () => {
  let app: Express;
  let apiKey: string;
  let testUserId: string;
  let testBankAccountId: string;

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
    if (testBankAccountId) {
      await prisma.employeeBankAccount.delete({
        where: { id: testBankAccountId },
      });
    }
    await prisma.user.deleteMany({
      where: { email: { contains: 'test-bank' } },
    });
    await prisma.$disconnect();
  });

  describe('POST /api/v1/employee-bank-accounts', () => {
    it('should create a new bank account', async () => {
      const response = await request(app)
        .post('/api/v1/employee-bank-accounts')
        .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('should filter by user ID', async () => {
      const response = await request(app)
        .get(`/api/v1/employee-bank-accounts?userId=${testUserId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body.every((account: any) => account.userId === testUserId)).toBe(true);
    });
  });

  describe('GET /api/v1/employee-bank-accounts/:id', () => {
    it('should get bank account details', async () => {
      if (!testBankAccountId) {
        const createResponse = await request(app)
          .post('/api/v1/employee-bank-accounts')
          .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('id', testBankAccountId);
      expect(response.body).toHaveProperty('accountType');
      // Account number should be masked
      expect(response.body.accountNumber).toMatch(/\*\*\*\*\d{4}/);
    });

    it('should return 404 for non-existent bank account', async () => {
      await request(app)
        .get('/api/v1/employee-bank-accounts/non-existent-id')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(404);
    });
  });

  describe('PUT /api/v1/employee-bank-accounts/:id', () => {
    it('should update bank account', async () => {
      if (!testBankAccountId) {
        const createResponse = await request(app)
          .post('/api/v1/employee-bank-accounts')
          .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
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
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      // Verify it's deleted
      await request(app)
        .get(`/api/v1/employee-bank-accounts/${deleteId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(404);
    });
  });

  describe('GET /api/v1/employees/:id/bank-accounts', () => {
    it('should get employee bank accounts', async () => {
      const response = await request(app)
        .get(`/api/v1/employees/${testUserId}/bank-accounts`)
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.every((account: any) => account.userId === testUserId)).toBe(true);
    });
  });
});

