/**
 * E2E Test for Authentication System
 * Tests the complete authentication flow with username/password and JWT tokens
 */

import axios from 'axios';
import prisma from '../src/lib/prisma';
import { hashApiKey } from '../src/middleware/auth';
import bcrypt from 'bcrypt';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000';
const API_V1_URL = `${API_BASE_URL}/api/v1`;
const TEST_EMAIL = 'test-auth@servicedepartment.com';
const TEST_PASSWORD = 'TestPassword123!';

async function testAuthentication() {
  console.log('\n🔍 E2E Authentication Test\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Get or create a test user with password
    console.log('\n📝 Step 1: Setting up test user...');
    let user = await prisma.user.findFirst({
      where: { email: TEST_EMAIL },
      include: { apiKey: true },
    });

    if (!user) {
      // Create new user with password
      const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
      
      user = await prisma.user.create({
        data: {
          email: TEST_EMAIL,
          name: 'E2E Test User',
          role: 'staff',
          passwordHash: passwordHash,
          isActive: true,
        },
        include: { apiKey: true },
      });
      console.log(`   ✅ Created new test user`);
    } else {
      // Update existing user to ensure password is set
      if (!user.passwordHash) {
        const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
        user = await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash },
          include: { apiKey: true },
        });
        console.log(`   ✅ Updated existing user with password`);
      } else {
        console.log(`   ✅ Found existing test user`);
      }
    }

    console.log(`   📋 User ID: ${user.id}`);
    console.log(`   📋 User Email: ${user.email}`);
    console.log(`   📋 User Role: ${user.role}`);
    console.log(`   📋 User Active: ${user.isActive}`);

    // Step 2: Test login endpoint
    console.log('\n🔐 Step 2: Testing login endpoint...`);

    // Test login with valid credentials
    console.log('   Testing login with valid credentials...');
    let jwtToken: string;
    try {
      const loginResponse = await axios.post(`${API_V1_URL}/auth/login`, {
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      
      if (loginResponse.status === 200 && loginResponse.data.data?.token) {
        jwtToken = loginResponse.data.data.token;
        console.log('   ✅ Login successful!');
        console.log(`   📋 JWT Token: ${jwtToken.substring(0, 20)}...`);
        console.log(`   📋 User: ${loginResponse.data.data.name} (${loginResponse.data.data.email})`);
      } else {
        throw new Error('Login response missing token');
      }
    } catch (error: any) {
      console.log(`   ❌ Login failed:`, error.response?.data || error.message);
      throw error;
    }

    // Test login with invalid credentials
    console.log('   Testing login with invalid credentials...');
    try {
      await axios.post(`${API_V1_URL}/auth/login`, {
        email: TEST_EMAIL,
        password: 'wrong-password',
      });
      console.log('   ❌ Should have failed but succeeded');
    } catch (error: any) {
      if (error.response?.status === 400 || error.response?.status === 401) {
        console.log('   ✅ Correctly rejected invalid credentials');
      } else {
        console.log(`   ⚠️  Unexpected status: ${error.response?.status}`);
      }
    }

    // Step 3: Test /users/me endpoint with JWT token
    console.log('\n🌐 Step 3: Testing /users/me endpoint with JWT token...');
    
    // Test without token
    console.log('   Testing without token...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`);
      console.log('   ❌ Should have failed but got:', response.status);
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('   ✅ Correctly returned 401 (Unauthorized)');
      } else {
        console.log(`   ⚠️  Unexpected status: ${error.response?.status}`);
      }
    }

    // Test with invalid token
    console.log('   Testing with invalid token...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { Authorization: 'Bearer invalid_token_12345' },
      });
      console.log('   ❌ Should have failed but got:', response.status);
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log('   ✅ Correctly returned 401 (Unauthorized)');
      } else if (error.response?.status === 404) {
        console.log('   ⚠️  Got 404 instead of 401 - route may not be registered');
      } else {
        console.log(`   ⚠️  Unexpected status: ${error.response?.status}`);
      }
    }

    // Test with valid JWT token
    console.log('   Testing with valid JWT token...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      
      if (response.status === 200) {
        console.log('   ✅ Successfully authenticated!');
        console.log(`   📋 Response data:`, JSON.stringify(response.data, null, 2));
        
        if (response.data.data) {
          const userData = response.data.data;
          console.log(`   📋 User ID: ${userData.id}`);
          console.log(`   📋 User Email: ${userData.email}`);
          console.log(`   📋 User Name: ${userData.name}`);
          console.log(`   📋 User Role: ${userData.role}`);
        }
      } else {
        console.log(`   ⚠️  Unexpected status: ${response.status}`);
      }
    } catch (error: any) {
      if (error.response) {
        console.log(`   ❌ Request failed with status ${error.response.status}`);
        console.log(`   📋 Response:`, JSON.stringify(error.response.data, null, 2));
        
        if (error.response.status === 404) {
          console.log('\n   🔍 DIAGNOSIS: 404 error suggests:');
          console.log('      - Route is not registered in Express');
          console.log('      - Route path mismatch');
          console.log('      - Middleware not calling next()');
        } else if (error.response.status === 401) {
          console.log('\n   🔍 DIAGNOSIS: 401 error suggests:');
          console.log('      - JWT token invalid or expired');
          console.log('      - User not found or inactive');
        }
      } else {
        console.log(`   ❌ Network error:`, error.message);
      }
    }

    // Step 4: Test route registration
    console.log('\n🔍 Step 4: Checking route registration...');
    console.log('   Testing if route exists by checking response headers...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
        validateStatus: () => true, // Don't throw on any status
      });
      
      console.log(`   📋 Status Code: ${response.status}`);
      
      if (response.status === 404) {
        console.log('   ❌ Route returns 404 - route is NOT registered');
      } else if (response.status === 401) {
        console.log('   ✅ Route is registered (returns 401, not 404)');
      } else if (response.status === 200) {
        console.log('   ✅ Route is registered and working!');
      }
    } catch (error: any) {
      console.log(`   ❌ Error checking route:`, error.message);
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ E2E Test Complete\n');

  } catch (error: any) {
    console.error('\n❌ E2E Test Failed:');
    console.error(error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testAuthentication();









