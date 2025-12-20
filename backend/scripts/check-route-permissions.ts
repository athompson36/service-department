/**
 * Check Route Permissions and Availability
 * Tests which routes are available and what permissions they require
 */

import axios from 'axios';

const API_URL = process.env.API_URL || 'http://192.168.4.100:4000';
const TEST_API_KEY = process.env.TEST_API_KEY || 'tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349';

interface RouteTest {
  path: string;
  method: 'GET' | 'POST';
  requiresAuth: boolean;
  requiresAdmin: boolean;
  available: boolean;
  status?: number;
  error?: string;
}

const routesToTest: Array<{ path: string; method: 'GET' | 'POST'; requiresAuth: boolean; requiresAdmin: boolean }> = [
  // Public routes (no auth required)
  { path: '/api/parts', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/parts/most-used', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/quotes', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/invoices', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/suppliers', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/scheduling/upcoming', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/payments/cash-flow', method: 'GET', requiresAuth: false, requiresAdmin: false },
  
  // Auth required routes
  { path: '/api/compliance', method: 'GET', requiresAuth: true, requiresAdmin: false },
  { path: '/api/compliance/upcoming', method: 'GET', requiresAuth: true, requiresAdmin: false },
  
  // V1 routes
  { path: '/api/v1/parts', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/v1/quotes', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/v1/invoices', method: 'GET', requiresAuth: false, requiresAdmin: false },
  { path: '/api/v1/compliance', method: 'GET', requiresAuth: true, requiresAdmin: false },
];

async function testRoute(route: typeof routesToTest[0]): Promise<RouteTest> {
  const result: RouteTest = {
    path: route.path,
    method: route.method,
    requiresAuth: route.requiresAuth,
    requiresAdmin: route.requiresAdmin,
    available: false,
  };

  // Test without auth
  try {
    const response = await axios({
      method: route.method.toLowerCase(),
      url: `${API_URL}${route.path}`,
      validateStatus: () => true, // Don't throw on any status
    });
    
    result.status = response.status;
    
    if (response.status === 200 || response.status === 201) {
      result.available = true;
      return result;
    } else if (response.status === 401 && route.requiresAuth) {
      // Expected 401, try with auth
    } else if (response.status === 404) {
      result.error = 'Route not found (404)';
      return result;
    } else {
      result.error = `Unexpected status: ${response.status}`;
      return result;
    }
  } catch (error: any) {
    if (error.response?.status === 404) {
      result.error = 'Route not found (404)';
      return result;
    }
    result.error = error.message;
    return result;
  }

  // Test with auth if route requires it or if we got 401
  if (route.requiresAuth || result.status === 401) {
    try {
      const response = await axios({
        method: route.method.toLowerCase(),
        url: `${API_URL}${route.path}`,
        headers: {
          'Authorization': `Bearer ${TEST_API_KEY}`,
          'x-api-key': TEST_API_KEY,
        },
        validateStatus: () => true,
      });
      
      result.status = response.status;
      
      if (response.status === 200 || response.status === 201) {
        result.available = true;
      } else if (response.status === 403) {
        result.error = 'Forbidden (403) - May require admin role';
      } else if (response.status === 404) {
        result.error = 'Route not found (404) even with auth';
      } else {
        result.error = `Status: ${response.status}`;
      }
    } catch (error: any) {
      result.error = error.message;
    }
  }

  return result;
}

async function main() {
  console.log('🔍 Checking Route Permissions and Availability\n');
  console.log(`API URL: ${API_URL}`);
  console.log(`API Key: ${TEST_API_KEY ? '***' + TEST_API_KEY.slice(-4) : 'Not provided'}\n`);
  console.log('='.repeat(80));

  const results: RouteTest[] = [];

  for (const route of routesToTest) {
    const result = await testRoute(route);
    results.push(result);
    
    const status = result.available ? '✅' : '❌';
    const auth = result.requiresAuth ? '🔐' : '🌐';
    console.log(`${status} ${auth} ${route.method} ${route.path}`);
    if (result.status) {
      console.log(`   Status: ${result.status}`);
    }
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
    console.log('');
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log('='.repeat(80));
  console.log('\n📊 Summary:\n');
  
  const available = results.filter(r => r.available).length;
  const unavailable = results.filter(r => !r.available).length;
  const requiresAuth = results.filter(r => r.requiresAuth && r.available).length;
  const requiresAdmin = results.filter(r => r.requiresAdmin && r.available).length;
  
  console.log(`✅ Available: ${available}`);
  console.log(`❌ Unavailable: ${unavailable}`);
  console.log(`🔐 Require Auth: ${requiresAuth}`);
  console.log(`👑 Require Admin: ${requiresAdmin}`);
  
  console.log('\n❌ Unavailable Routes:');
  results.filter(r => !r.available).forEach(r => {
    console.log(`   ${r.method} ${r.path} - ${r.error || 'Unknown error'}`);
  });
}

main().catch(console.error);

