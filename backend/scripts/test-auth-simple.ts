/**
 * Simple Authentication Diagnostic Test
 * Tests the authentication flow step by step
 */

import axios from 'axios';

const API_V1_URL = 'http://localhost:4000/api/v1';
const ROD_API_KEY = 'tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349';

async function testAuth() {
  console.log('🔍 Simple Authentication Test\n');
  console.log('Testing:', `${API_V1_URL}/users/me`);
  console.log('API Key:', `${ROD_API_KEY.substring(0, 20)}...\n`);

  try {
    const response = await axios.get(`${API_V1_URL}/users/me`, {
      headers: {
        'Authorization': `Bearer ${ROD_API_KEY}`,
      },
      validateStatus: () => true, // Don't throw on any status
    });

    console.log('Response Status:', response.status);
    console.log('Response Headers:', JSON.stringify(response.headers, null, 2));
    console.log('Response Data:', JSON.stringify(response.data, null, 2));

    if (response.status === 200) {
      console.log('\n✅ SUCCESS! Authentication works!');
    } else if (response.status === 401) {
      console.log('\n⚠️  Got 401 - Authentication failed (key might be invalid)');
    } else if (response.status === 500) {
      console.log('\n❌ Got 500 - Server error (check backend logs)');
      console.log('   The backend should be logging the actual error.');
      console.log('   Look for [AUTH DEBUG] messages in the backend terminal.');
    } else {
      console.log(`\n⚠️  Unexpected status: ${response.status}`);
    }
  } catch (error: any) {
    console.error('❌ Request failed:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

testAuth();









