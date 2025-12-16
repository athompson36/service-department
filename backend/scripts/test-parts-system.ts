/**
 * Comprehensive test of the parts/materials system
 * Tests database connection, API endpoints, and data flow
 */

import prisma from '../src/lib/prisma';
import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000/api/v1';
const API_KEY = process.env.ADMIN_API_KEY || '';

async function testDatabaseConnection() {
  console.log('\n=== Testing Database Connection ===');
  try {
    // Test basic connection
    await prisma.$connect();
    console.log('✅ Prisma client connected');

    // Test query
    const count = await prisma.part.count();
    console.log(`✅ Database query successful - Found ${count} parts in database`);

    // Test schema
    const samplePart = await prisma.part.findFirst();
    if (samplePart) {
      console.log('✅ Sample part found:', {
        id: samplePart.id,
        name: samplePart.name,
        partNumber: samplePart.partNumber,
        category: samplePart.category,
      });
    } else {
      console.log('⚠️  No parts found in database (this is OK if none have been imported)');
    }

    return true;
  } catch (error: any) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Error details:', error);
    return false;
  }
}

async function testGetPartsEndpoint() {
  console.log('\n=== Testing GET /api/v1/parts Endpoint ===');
  try {
    const response = await axios.get(`${API_BASE_URL}/parts`, {
      headers: API_KEY ? { 'Authorization': `Bearer ${API_KEY}` } : {},
      validateStatus: () => true, // Don't throw on any status
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response data:`, JSON.stringify(response.data, null, 2));

    if (response.status === 200) {
      const parts = response.data.data || [];
      console.log(`✅ GET endpoint working - Found ${parts.length} parts`);
      if (parts.length > 0) {
        console.log('Sample part:', parts[0]);
      }
      return true;
    } else {
      console.error(`❌ GET endpoint failed with status ${response.status}`);
      console.error('Error:', response.data);
      return false;
    }
  } catch (error: any) {
    console.error('❌ GET endpoint request failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    return false;
  }
}

async function testGetPartsEndpointNoAuth() {
  console.log('\n=== Testing GET /api/v1/parts (No Auth) ===');
  try {
    const response = await axios.get(`${API_BASE_URL}/parts`, {
      validateStatus: () => true,
    });

    console.log(`Response status: ${response.status}`);
    if (response.status === 200) {
      console.log('✅ GET endpoint works without authentication');
      return true;
    } else {
      console.log(`⚠️  GET endpoint returned status ${response.status} without auth`);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Request failed:', error.message);
    return false;
  }
}

async function testCreatePart() {
  console.log('\n=== Testing POST /api/v1/parts (Create Part) ===');
  if (!API_KEY) {
    console.log('⚠️  Skipping - No API key provided');
    return false;
  }

  try {
    const testPart = {
      name: `Test Part ${Date.now()}`,
      partNumber: `TEST-${Date.now()}`,
      category: 'Test',
      defaultUnit: 'each',
      description: 'Test part created by diagnostic script',
    };

    const response = await axios.post(`${API_BASE_URL}/parts`, testPart, {
      headers: { 'Authorization': `Bearer ${API_KEY}` },
      validateStatus: () => true,
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response data:`, JSON.stringify(response.data, null, 2));

    if (response.status === 201) {
      console.log('✅ Create part endpoint working');
      // Clean up test part
      if (response.data.data?.id) {
        try {
          await prisma.part.delete({ where: { id: response.data.data.id } });
          console.log('✅ Test part cleaned up');
        } catch (e) {
          console.log('⚠️  Could not clean up test part:', e);
        }
      }
      return true;
    } else {
      console.error(`❌ Create endpoint failed with status ${response.status}`);
      console.error('Error:', response.data);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Create endpoint request failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    return false;
  }
}

async function testImportEndpoint() {
  console.log('\n=== Testing POST /api/v1/parts/import/csv ===');
  if (!API_KEY) {
    console.log('⚠️  Skipping - No API key provided');
    return false;
  }

  // Create a test CSV
  const testCSV = `Item #,Name,Description,Category,Default Unit
TEST-001,Test Material 1,Test Description 1,Test Category,each
TEST-002,Test Material 2,Test Description 2,Test Category,each`;

  try {
    const FormData = require('form-data');
    const formData = new FormData();
    formData.append('file', Buffer.from(testCSV), {
      filename: 'test.csv',
      contentType: 'text/csv',
    });

    const response = await axios.post(`${API_BASE_URL}/parts/import/csv`, formData, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        ...formData.getHeaders(),
      },
      validateStatus: () => true,
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response data:`, JSON.stringify(response.data, null, 2));

    if (response.status === 200) {
      console.log('✅ Import endpoint working');
      const result = response.data.data;
      console.log(`   Created: ${result.created}, Skipped: ${result.skipped}, Errors: ${result.errors}`);
      
      // Clean up test parts
      if (result.created > 0) {
        try {
          await prisma.part.deleteMany({
            where: {
              OR: [
                { partNumber: 'TEST-001' },
                { partNumber: 'TEST-002' },
              ],
            },
          });
          console.log('✅ Test parts cleaned up');
        } catch (e) {
          console.log('⚠️  Could not clean up test parts:', e);
        }
      }
      return true;
    } else {
      console.error(`❌ Import endpoint failed with status ${response.status}`);
      console.error('Error:', response.data);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Import endpoint request failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    return false;
  }
}

async function checkDatabaseSchema() {
  console.log('\n=== Checking Database Schema ===');
  try {
    // Check if parts table exists
    const result = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'parts'
    `;
    
    if (Array.isArray(result) && result.length > 0) {
      console.log('✅ Parts table exists in database');
      
      // Check columns
      const columns = await prisma.$queryRaw`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'parts'
        ORDER BY ordinal_position
      `;
      console.log('✅ Table columns:', columns);
      return true;
    } else {
      console.error('❌ Parts table does not exist in database');
      console.log('⚠️  You may need to run: npx prisma migrate dev');
      return false;
    }
  } catch (error: any) {
    console.error('❌ Schema check failed:', error.message);
    return false;
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('PARTS/MATERIALS SYSTEM DIAGNOSTIC');
  console.log('='.repeat(60));
  console.log(`API Base URL: ${API_BASE_URL}`);
  console.log(`API Key: ${API_KEY ? `${API_KEY.substring(0, 10)}...` : 'NOT PROVIDED'}`);

  const results = {
    database: false,
    schema: false,
    getEndpoint: false,
    getEndpointNoAuth: false,
    createEndpoint: false,
    importEndpoint: false,
  };

  // Test database
  results.database = await testDatabaseConnection();
  results.schema = await checkDatabaseSchema();

  // Test endpoints
  results.getEndpoint = await testGetPartsEndpoint();
  results.getEndpointNoAuth = await testGetPartsEndpointNoAuth();
  results.createEndpoint = await testCreatePart();
  results.importEndpoint = await testImportEndpoint();

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('DIAGNOSTIC SUMMARY');
  console.log('='.repeat(60));
  console.log(`Database Connection: ${results.database ? '✅' : '❌'}`);
  console.log(`Database Schema: ${results.schema ? '✅' : '❌'}`);
  console.log(`GET /api/v1/parts (with auth): ${results.getEndpoint ? '✅' : '❌'}`);
  console.log(`GET /api/v1/parts (no auth): ${results.getEndpointNoAuth ? '✅' : '❌'}`);
  console.log(`POST /api/v1/parts (create): ${results.createEndpoint ? '✅' : '❌'}`);
  console.log(`POST /api/v1/parts/import/csv: ${results.importEndpoint ? '✅' : '❌'}`);

  const allPassed = Object.values(results).every(r => r);
  if (allPassed) {
    console.log('\n✅ All tests passed!');
  } else {
    console.log('\n❌ Some tests failed. Review the output above.');
  }

  await prisma.$disconnect();
  process.exit(allPassed ? 0 : 1);
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

