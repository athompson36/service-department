/**
 * E2E Test for Authentication API
 * Tests the authentication endpoints and /users/me endpoint with JWT tokens
 */

import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://192.168.4.100:4000';
const API_V1_URL = `${API_BASE_URL}/api/v1`;

// Test credentials
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@servicedepartment.com';
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'TestPassword123!';

async function testAuthenticationAPI() {
  console.log('\n🔍 E2E Authentication API Test\n');
  console.log('='.repeat(60));
  console.log(`🌐 Testing against: ${API_V1_URL}\n`);

  // Test 1: Health check
  console.log('📋 Test 1: Health Check');
  try {
    const response = await axios.get(`${API_BASE_URL}/`);
    console.log(`   ✅ Server is running (${response.status})`);
    console.log(`   📋 Response:`, response.data);
  } catch (error: any) {
    console.log(`   ❌ Server health check failed:`, error.message);
    return;
  }

  // Test 2: Test /users/me without API key
  console.log('\n📋 Test 2: /users/me without API key');
  try {
    const response = await axios.get(`${API_V1_URL}/users/me`, {
      validateStatus: () => true,
    });
    console.log(`   📋 Status: ${response.status}`);
    if (response.status === 401) {
      console.log('   ✅ Correctly returned 401 (Unauthorized)');
    } else if (response.status === 404) {
      console.log('   ❌ Got 404 - route may not be registered!');
      console.log('   📋 Response:', response.data);
    } else {
      console.log(`   ⚠️  Unexpected status: ${response.status}`);
      console.log('   📋 Response:', response.data);
    }
  } catch (error: any) {
    console.log(`   ❌ Error:`, error.message);
    if (error.response) {
      console.log(`   📋 Status: ${error.response.status}`);
      console.log('   📋 Response:', error.response.data);
    }
  }

  // Test 3: Test /users/me with invalid API key
  console.log('\n📋 Test 3: /users/me with invalid API key');
  try {
    const response = await axios.get(`${API_V1_URL}/users/me`, {
      headers: { Authorization: 'Bearer invalid_key_12345' },
      validateStatus: () => true,
    });
    console.log(`   📋 Status: ${response.status}`);
    if (response.status === 401) {
      console.log('   ✅ Correctly returned 401 (Unauthorized)');
    } else if (response.status === 404) {
      console.log('   ❌ Got 404 instead of 401 - route not registered!');
      console.log('   📋 Response:', response.data);
    } else {
      console.log(`   ⚠️  Unexpected status: ${response.status}`);
      console.log('   📋 Response:', response.data);
    }
  } catch (error: any) {
    console.log(`   ❌ Error:`, error.message);
    if (error.response) {
      console.log(`   📋 Status: ${error.response.status}`);
      console.log('   📋 Response:', error.response.data);
    }
  }

  // Test 4: Test /users/me with valid API key (Bearer)
  console.log('\n📋 Test 4: /users/me with valid API key (Bearer header)');
  try {
    const response = await axios.get(`${API_V1_URL}/users/me`, {
      headers: { Authorization: `Bearer ${TEST_API_KEY}` },
      validateStatus: () => true,
    });
    console.log(`   📋 Status: ${response.status}`);
    if (response.status === 200) {
      console.log('   ✅ SUCCESS! Authentication worked!');
      console.log('   📋 Response data:', JSON.stringify(response.data, null, 2));
    } else if (response.status === 401) {
      console.log('   ❌ Got 401 - API key authentication failed');
      console.log('   📋 Response:', response.data);
    } else if (response.status === 404) {
      console.log('   ❌ Got 404 - Route is NOT registered!');
      console.log('   📋 Response:', response.data);
      console.log('\n   🔍 DIAGNOSIS:');
      console.log('      - Route handler is not being called');
      console.log('      - Express is not matching the route');
      console.log('      - Check route registration in index.ts');
    } else {
      console.log(`   ⚠️  Unexpected status: ${response.status}`);
      console.log('   📋 Response:', response.data);
    }
  } catch (error: any) {
    console.log(`   ❌ Error:`, error.message);
    if (error.response) {
      console.log(`   📋 Status: ${error.response.status}`);
      console.log('   📋 Response:', error.response.data);
      
      if (error.response.status === 404) {
        console.log('\n   🔍 DIAGNOSIS: 404 error means:');
        console.log('      - Route is NOT registered in Express');
        console.log('      - Route path does not match');
        console.log('      - Middleware chain is broken');
      }
    } else {
      console.log('   📋 Network error - server may be unreachable');
    }
  }

  // Test 5: Test /users/me with x-api-key header
  console.log('\n📋 Test 5: /users/me with x-api-key header');
  try {
    const response = await axios.get(`${API_V1_URL}/users/me`, {
      headers: { 'x-api-key': TEST_API_KEY },
      validateStatus: () => true,
    });
    console.log(`   📋 Status: ${response.status}`);
    if (response.status === 200) {
      console.log('   ✅ SUCCESS with x-api-key header!');
      console.log('   📋 Response data:', JSON.stringify(response.data, null, 2));
    } else {
      console.log(`   ⚠️  Status: ${response.status}`);
      console.log('   📋 Response:', response.data);
    }
  } catch (error: any) {
    console.log(`   ❌ Error:`, error.message);
    if (error.response) {
      console.log(`   📋 Status: ${error.response.status}`);
      console.log('   📋 Response:', error.response.data);
    }
  }

  // Test 7: Compare with working endpoint
  console.log('\n📋 Test 7: Compare with working endpoint (/jobs)');
  try {
    const response = await axios.get(`${API_V1_URL}/jobs`, {
      validateStatus: () => true,
    });
    console.log(`   📋 Status: ${response.status}`);
    if (response.status === 200) {
      console.log('   ✅ /jobs endpoint works (returns 200)');
      console.log(`   📋 This confirms the API server is working`);
    } else {
      console.log(`   ⚠️  /jobs returned: ${response.status}`);
    }
  } catch (error: any) {
    console.log(`   ❌ Error:`, error.message);
  }

  // Test 8: Check route registration by testing different paths
  console.log('\n📋 Test 8: Testing route path variations');
  const paths = [
    '/users/me',
    '/api/v1/users/me',
    '/api/users/me',
  ];

  for (const path of paths) {
    try {
      const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
      const headers: any = { validateStatus: () => true };
      if (jwtToken) {
        headers.headers = { Authorization: `Bearer ${jwtToken}` };
      }
      const response = await axios.get(url, headers);
      console.log(`   ${path}: Status ${response.status}`);
    } catch (error: any) {
      if (error.response) {
        console.log(`   ${path}: Status ${error.response.status}`);
      } else {
        console.log(`   ${path}: ${error.message}`);
      }
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('✅ E2E API Test Complete\n');
}

// Run the test
testAuthenticationAPI().catch(console.error);









