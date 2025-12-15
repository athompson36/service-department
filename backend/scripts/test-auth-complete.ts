/**
 * Complete E2E Authentication Test
 * Tests the full authentication flow including /users/me endpoint
 */

import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashApiKey, verifyApiKey } from '../src/middleware/auth';
import dotenv from 'dotenv';

dotenv.config();

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000';
const API_V1_URL = `${API_BASE_URL}/api/v1`;

// Initialize Prisma
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ROD_API_KEY = 'tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349';
const ROD_EMAIL = 'rod@servicedepartment.com';

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    console.log(`\n🧪 ${name}...`);
    await fn();
    console.log(`   ✅ PASSED`);
  } catch (error: any) {
    console.log(`   ❌ FAILED: ${error.message}`);
    if (error.response) {
      console.log(`   Status: ${error.response.status}`);
      console.log(`   Response:`, JSON.stringify(error.response.data, null, 2));
    }
    throw error;
  }
}

async function runE2ETests() {
  console.log('🚀 Starting Complete Authentication E2E Tests\n');
  console.log(`API Base URL: ${API_V1_URL}`);
  const dbDisplay = connectionString ? connectionString.replace(/:[^:@]+@/, ':****@') : 'not set';
  console.log(`Database: ${dbDisplay}\n`);

  try {
    // Test 1: Verify API key exists in database
    await test('Step 1: Verify API key exists in database', async () => {
      const allKeys = await prisma.apiKey.findMany({
        where: { isActive: true },
      });

      let matchingKey = null;
      for (const keyRecord of allKeys) {
        const isValid = await verifyApiKey(ROD_API_KEY, keyRecord.key);
        if (isValid) {
          matchingKey = keyRecord;
          break;
        }
      }

      if (!matchingKey) {
        throw new Error('API key not found in database');
      }

      console.log(`   Found API key: ${matchingKey.id}`);
      console.log(`   Name: ${matchingKey.name}`);
      console.log(`   User ID: ${matchingKey.userId || 'Not linked'}`);
    });

    // Test 2: Verify user exists and is linked
    await test('Step 2: Verify user exists and is linked to API key', async () => {
      const user = await prisma.user.findUnique({
        where: { email: ROD_EMAIL },
        include: { apiKey: true },
      });

      if (!user) {
        throw new Error('User not found in database');
      }

      if (!user.apiKey) {
        throw new Error('User is not linked to an API key');
      }

      console.log(`   User ID: ${user.id}`);
      console.log(`   Name: ${user.name}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Role: ${user.role}`);
      console.log(`   Is Active: ${user.isActive}`);
      console.log(`   API Key ID: ${user.apiKey.id}`);
    });

    // Test 3: Test API key authentication (middleware)
    await test('Step 3: Test API key authentication without user context', async () => {
      try {
        const response = await axios.get(`${API_V1_URL}/users/me`, {
          headers: {
            'Authorization': `Bearer ${ROD_API_KEY}`,
          },
        });

        if (response.status !== 200) {
          throw new Error(`Expected 200, got ${response.status}`);
        }

        console.log(`   Status: ${response.status}`);
        console.log(`   User ID: ${response.data.data.id}`);
        console.log(`   Email: ${response.data.data.email}`);
      } catch (error: any) {
        if (error.response) {
          console.log(`   Status: ${error.response.status}`);
          console.log(`   Error:`, JSON.stringify(error.response.data, null, 2));
        }
        throw error;
      }
    });

    // Test 4: Test /users/me endpoint response structure
    await test('Step 4: Verify /users/me response structure', async () => {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: {
          'Authorization': `Bearer ${ROD_API_KEY}`,
        },
      });

      const user = response.data.data;

      // Check required fields
      const requiredFields = ['id', 'email', 'name', 'role', 'isActive'];
      for (const field of requiredFields) {
        if (!(field in user)) {
          throw new Error(`Missing required field: ${field}`);
        }
      }

      // Check Decimal fields are numbers or null
      if (user.hourlyRate !== null && typeof user.hourlyRate !== 'number') {
        throw new Error(`hourlyRate should be number or null, got ${typeof user.hourlyRate}`);
      }

      if (user.salary !== null && typeof user.salary !== 'number') {
        throw new Error(`salary should be number or null, got ${typeof user.salary}`);
      }

      // Check apiKey relation
      if (!user.apiKey) {
        throw new Error('apiKey relation is missing');
      }

      console.log(`   All required fields present`);
      console.log(`   Decimal fields properly serialized`);
      console.log(`   API key relation included`);
    });

    // Test 5: Test Prisma query directly
    await test('Step 5: Test Prisma query directly (simulating /users/me)', async () => {
      const user = await prisma.user.findUnique({
        where: { email: ROD_EMAIL },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
          employeeId: true,
          hireDate: true,
          terminationDate: true,
          hourlyRate: true,
          salary: true,
          payType: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          state: true,
          postalCode: true,
          emergencyContactName: true,
          emergencyContactPhone: true,
          quickbooksEmployeeId: true,
          quickbooksSyncStatus: true,
          quickbooksSyncedAt: true,
          payrollJson: true,
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          apiKey: {
            select: {
              id: true,
              name: true,
              rateLimit: true,
              lastUsedAt: true,
              expiresAt: true,
              isActive: true,
            },
          },
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Try to serialize (this is where errors often occur)
      const userData = {
        ...user,
        hourlyRate: user.hourlyRate ? Number(user.hourlyRate) : null,
        salary: user.salary ? Number(user.salary) : null,
      };

      // This should not throw
      JSON.stringify(userData);

      console.log(`   Prisma query successful`);
      console.log(`   JSON serialization successful`);
    });

    // Test 6: Test without API key (should fail)
    await test('Step 6: Test /users/me without API key (should fail)', async () => {
      try {
        await axios.get(`${API_V1_URL}/users/me`);
        throw new Error('Should have returned 401');
      } catch (error: any) {
        if (error.response?.status === 401) {
          console.log(`   Correctly returned 401 (Unauthorized)`);
        } else {
          throw new Error(`Expected 401, got ${error.response?.status || 'network error'}`);
        }
      }
    });

    // Test 7: Test with invalid API key (should fail)
    await test('Step 7: Test /users/me with invalid API key (should fail)', async () => {
      try {
        await axios.get(`${API_V1_URL}/users/me`, {
          headers: {
            'Authorization': 'Bearer invalid_key_12345',
          },
        });
        throw new Error('Should have returned 401');
      } catch (error: any) {
        if (error.response?.status === 401) {
          console.log(`   Correctly returned 401 (Unauthorized)`);
        } else {
          throw new Error(`Expected 401, got ${error.response?.status || 'network error'}`);
        }
      }
    });

    console.log('\n✅ All authentication E2E tests passed!');
    console.log('\n📋 Summary:');
    console.log('   ✅ API key exists and is valid');
    console.log('   ✅ User exists and is linked');
    console.log('   ✅ Authentication middleware works');
    console.log('   ✅ /users/me endpoint works');
    console.log('   ✅ Response structure is correct');
    console.log('   ✅ Prisma queries work');
    console.log('   ✅ Error handling works');

  } catch (error: any) {
    console.error('\n❌ E2E Test Suite Failed');
    console.error('Error:', error.message);
    if (error.response) {
      console.error('Response Status:', error.response.status);
      console.error('Response Data:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

runE2ETests()
  .then(() => {
    console.log('\n✅ Test suite completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Test suite failed:', error);
    process.exit(1);
  });

