/**
 * Get or create an API key for E2E testing
 * This script helps retrieve an existing API key or create a test user with API key
 */

import axios from 'axios';

const API_URL = process.env.API_URL || 'http://192.168.4.100:4000';

async function getOrCreateApiKey() {
  console.log('🔑 Getting API Key for E2E Tests\n');
  console.log(`API URL: ${API_URL}\n`);

  // First, try to create a test user via employees endpoint (if it doesn't require auth)
  try {
    console.log('Attempting to create test user...');
    const response = await axios.post(`${API_URL}/api/employees`, {
      name: 'E2E Test User',
      email: `e2e-test-${Date.now()}@example.com`,
      role: 'admin',
    });
    
    if (response.data.data && response.data.data.apiKey) {
      console.log('\n✅ Test user created successfully!');
      console.log('\n🔑 API KEY:');
      console.log(response.data.data.apiKey);
      console.log('\n💡 Use this key with:');
      console.log(`export TEST_API_KEY="${response.data.data.apiKey}"`);
      return response.data.data.apiKey;
    }
  } catch (error: any) {
    console.log('❌ Could not create user via API:', error.response?.status, error.response?.statusText);
    console.log('\n📝 To get an API key, you can:');
    console.log('1. SSH to the server and run:');
    console.log('   docker exec service-department-backend npx ts-node scripts/generate-api-key.ts <email>');
    console.log('\n2. Or check existing users in the database');
    console.log('\n3. Or use an existing API key if you have one');
  }
}

getOrCreateApiKey();

