/**
 * E2E Test for Authentication System
 * Tests the complete authentication flow including /users/me endpoint
 */

import axios from 'axios';
import prisma from '../src/lib/prisma';
import { generateApiKey, hashApiKey, verifyApiKey } from '../src/middleware/auth';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000';
const API_V1_URL = `${API_BASE_URL}/api/v1`;

async function testAuthentication() {
  console.log('\n🔍 E2E Authentication Test\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Get or create a test user
    console.log('\n📝 Step 1: Setting up test user...');
    let user = await prisma.user.findFirst({
      where: { email: 'test-auth@servicedepartment.com' },
      include: { apiKey: true },
    });

    let apiKey: string;
    if (user && user.apiKey) {
      // Use existing API key (we'll need to verify it works)
      console.log('   ✅ Found existing test user');
      // We can't retrieve the plain key, so we'll create a new one
      const newKey = await generateApiKey();
      const hashedKey = await hashApiKey(newKey);
      
      // Create new API key for the user
      const keyRecord = await prisma.apiKey.create({
        data: {
          key: hashedKey,
          name: 'E2E Test Key',
          userId: user.id,
          rateLimit: 1000,
          isActive: true,
        },
      });
      
      apiKey = newKey;
      console.log(`   ✅ Created new API key for user`);
    } else {
      // Create new user and API key
      const newKey = await generateApiKey();
      const hashedKey = await hashApiKey(newKey);
      
      const keyRecord = await prisma.apiKey.create({
        data: {
          key: hashedKey,
          name: 'E2E Test Key',
          rateLimit: 1000,
          isActive: true,
        },
      });

      user = await prisma.user.create({
        data: {
          email: 'test-auth@servicedepartment.com',
          name: 'E2E Test User',
          role: 'staff',
          apiKeyId: keyRecord.id,
          isActive: true,
        },
        include: { apiKey: true },
      });

      apiKey = newKey;
      console.log(`   ✅ Created new test user and API key`);
    }

    console.log(`   📋 User ID: ${user.id}`);
    console.log(`   📋 User Email: ${user.email}`);
    console.log(`   📋 User Role: ${user.role}`);
    console.log(`   📋 User Active: ${user.isActive}`);
    console.log(`   🔑 API Key: ${apiKey.substring(0, 20)}...`);

    // Step 2: Test API key verification
    console.log('\n🔐 Step 2: Testing API key verification...');
    const storedHash = user.apiKey!.key;
    const isValid = await verifyApiKey(apiKey, storedHash);
    console.log(`   ${isValid ? '✅' : '❌'} API key verification: ${isValid ? 'PASSED' : 'FAILED'}`);

    if (!isValid) {
      throw new Error('API key verification failed');
    }

    // Step 3: Test /users/me endpoint
    console.log('\n🌐 Step 3: Testing /users/me endpoint...');
    
    // Test without API key
    console.log('   Testing without API key...');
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

    // Test with invalid API key
    console.log('   Testing with invalid API key...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { Authorization: 'Bearer invalid_key_12345' },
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

    // Test with valid API key
    console.log('   Testing with valid API key...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { Authorization: `Bearer ${apiKey}` },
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
          console.log('      - API key not matching');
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
        headers: { Authorization: `Bearer ${apiKey}` },
        validateStatus: () => true, // Don't throw on any status
      });
      
      console.log(`   📋 Status Code: ${response.status}`);
      console.log(`   📋 Headers:`, JSON.stringify(response.headers, null, 2));
      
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

    // Step 5: Test with x-api-key header
    console.log('\n🔍 Step 5: Testing with x-api-key header...');
    try {
      const response = await axios.get(`${API_V1_URL}/users/me`, {
        headers: { 'x-api-key': apiKey },
        validateStatus: () => true,
      });
      
      console.log(`   📋 Status Code: ${response.status}`);
      if (response.status === 200) {
        console.log('   ✅ Success with x-api-key header!');
      } else {
        console.log(`   ⚠️  Status: ${response.status}`);
      }
    } catch (error: any) {
      console.log(`   ❌ Error:`, error.message);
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









