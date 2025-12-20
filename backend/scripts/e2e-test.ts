/**
 * End-to-End Test Script
 * 
 * Tests the entire system workflow from customer creation to invoice payment
 * 
 * Usage:
 *   ts-node scripts/e2e-test.ts
 *   ts-node scripts/e2e-test.ts --api-url http://localhost:4000
 */

import axios from 'axios';

// Parse command line arguments
const args = process.argv.slice(2);
const apiUrlArg = args.find(arg => arg.startsWith('--api-url'));
const API_URL = process.env.API_URL || (apiUrlArg ? apiUrlArg.split('=')[1] : null) || 'http://localhost:4000';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration?: number;
}

const results: TestResult[] = [];

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  const startTime = Date.now();
  try {
    await fn();
    const duration = Date.now() - startTime;
    results.push({ name, passed: true, duration });
    console.log(`✅ ${name} (${duration}ms)`);
    // Small delay to avoid rate limiting
    await delay(100);
  } catch (error: any) {
    const duration = Date.now() - startTime;
    const errorMessage = error.response 
      ? `${error.response.status} ${error.response.statusText}: ${error.response.data?.error?.message || error.message}`
      : error.message;
    results.push({ name, passed: false, error: errorMessage, duration });
    console.error(`❌ ${name}: ${errorMessage} (${duration}ms)`);
    // Small delay even on error
    await delay(100);
  }
}

// Test data
let customerId: string;
let billingProfileId: string;
let jobId: string;
let quoteId: string;
let invoiceId: string;
let payrollRunId: string;
let bankAccountId: string;
let apiKey: string | undefined;

async function runE2ETests() {
  console.log('\n🧪 End-to-End System Test\n');
  console.log('='.repeat(60));
  console.log(`API URL: ${API_URL}\n`);

  // ============================================
  // Phase 1: Health Check & API Status
  // ============================================
  await test('Health check endpoint', async () => {
    const response = await axios.get(`${API_URL}/`);
    if (response.data.status !== 'ok') {
      throw new Error('Health check failed');
    }
  });

  await test('API documentation available', async () => {
    const response = await axios.get(`${API_URL}/api-docs.json`);
    if (!response.data.openapi) {
      throw new Error('API docs not available');
    }
  });

  // ============================================
  // Phase 2: Authentication & API Keys
  // ============================================
  await test('Create API key (skipped - requires auth)', async () => {
    // Note: This requires an existing API key to create a new one
    // For e2e, we'll skip this test since we don't have an API key yet
    console.log('   ⚠️  Skipping API key creation (requires existing API key for auth)');
    // This test is expected to be skipped in a fresh environment
  });

  // ============================================
  // Phase 3: Customer Management
  // ============================================
  await test('Create customer', async () => {
    const response = await axios.post(`${API_URL}/api/v1/customers`, {
      name: 'E2E Test Customer',
      phone: '555-0100',
      primaryEmail: 'e2e-test@example.com',
      notes: 'Created by E2E test script',
    });
    customerId = response.data.data.id;
    if (!customerId) {
      throw new Error('Customer ID not returned');
    }
  });

  await test('Get customer by ID', async () => {
    const response = await axios.get(`${API_URL}/api/v1/customers/${customerId}`);
    if (response.data.data.name !== 'E2E Test Customer') {
      throw new Error('Customer data mismatch');
    }
  });

  await test('List all customers', async () => {
    const response = await axios.get(`${API_URL}/api/v1/customers`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Customers list is not an array');
    }
    const found = response.data.data.find((c: any) => c.id === customerId);
    if (!found) {
      throw new Error('Created customer not found in list');
    }
  });

  // ============================================
  // Phase 4: Billing Profile
  // ============================================
  await test('Create billing profile', async () => {
    const response = await axios.post(`${API_URL}/api/v1/customers/${customerId}/billing-profiles`, {
      billingName: 'E2E Test Billing',
      billingAddressLine1: '123 Test St',
      city: 'Grand Forks',
      state: 'ND',
      postalCode: '58201',
      country: 'USA',
    });
    billingProfileId = response.data.data.id;
    if (!billingProfileId) {
      throw new Error('Billing profile ID not returned');
    }
  });

  // ============================================
  // Phase 5: Job Creation
  // ============================================
  await test('Create job', async () => {
    const response = await axios.post(`${API_URL}/api/v1/jobs`, {
      customerId,
      billingProfileId,
      contactName: 'Test Contact',
      contactPhone: '555-0101',
      jobSiteAddressLine1: '456 Job Site Ave',
      city: 'Grand Forks',
      state: 'ND',
      postalCode: '58201',
      country: 'USA',
      notes: 'E2E test job - electrical panel installation',
    });
    jobId = response.data.data.id;
    if (!jobId) {
      throw new Error('Job ID not returned');
    }
    if (!response.data.data.jobNumber) {
      throw new Error('Job number not generated');
    }
  });

  await test('Get job by ID', async () => {
    const response = await axios.get(`${API_URL}/api/v1/jobs/${jobId}`);
    if (response.data.data.customerId !== customerId) {
      throw new Error('Job customer mismatch');
    }
  });

  await test('List all jobs', async () => {
    const response = await axios.get(`${API_URL}/api/v1/jobs`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Jobs list is not an array');
    }
  });

  // ============================================
  // Phase 6: Parts & Materials
  // ============================================
  await test('List parts', async () => {
    const response = await axios.get(`${API_URL}/api/v1/parts`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Parts list is not an array');
    }
  });

  await test('Get most-used parts', async () => {
    const response = await axios.get(`${API_URL}/api/v1/parts/most-used`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Most-used parts is not an array');
    }
  });

  // ============================================
  // Phase 7: Job Materials
  // ============================================
  await test('Add materials to job', async () => {
    // First, get a part to use
    const partsResponse = await axios.get(`${API_URL}/api/v1/parts?limit=1`);
    if (partsResponse.data.data.length === 0) {
      console.log('   ⚠️  No parts available, skipping material test');
      return;
    }
    const part = partsResponse.data.data[0];

    const response = await axios.post(`${API_URL}/api/v1/jobs/${jobId}/materials`, {
      materials: [{
        partId: part.id,
        quantity: 5,
        unit: part.defaultUnit || 'ea',
        source: 'truck_stock',
        notes: 'E2E test material',
      }],
    });
    if (!Array.isArray(response.data.data) || response.data.data.length === 0) {
      throw new Error('Materials not returned');
    }
  });

  await test('Get job materials', async () => {
    const response = await axios.get(`${API_URL}/api/v1/jobs/${jobId}/materials`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Job materials is not an array');
    }
  });

  // ============================================
  // Phase 8: Quote Generation
  // ============================================
  await test('Generate quote for job', async () => {
    const response = await axios.post(`${API_URL}/api/v1/quotes/jobs/${jobId}/generate-quote`, {
      useAI: false,
      quoteConfig: {
        materialMarkupPercent: 30,
        serviceFee: 150,
        minimumCharge: 500,
      },
    });
    quoteId = response.data.data.id;
    if (!quoteId) {
      throw new Error('Quote ID not returned');
    }
    if (!response.data.data.quoteNumber) {
      throw new Error('Quote number not generated');
    }
  });

  await test('Get quote by ID', async () => {
    const response = await axios.get(`${API_URL}/api/v1/quotes/${quoteId}`);
    if (response.data.data.jobId !== jobId) {
      throw new Error('Quote job mismatch');
    }
  });

  await test('List all quotes', async () => {
    const response = await axios.get(`${API_URL}/api/v1/quotes`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Quotes list is not an array');
    }
  });

  // ============================================
  // Phase 9: Invoice Generation
  // ============================================
  await test('Update job status through workflow', async () => {
    // Transition through proper workflow: lead -> estimating -> scheduled -> working -> complete
    await axios.put(`${API_URL}/api/v1/jobs/${jobId}`, {
      status: 'estimating',
    });
    await axios.put(`${API_URL}/api/v1/jobs/${jobId}`, {
      status: 'scheduled',
    });
    await axios.put(`${API_URL}/api/v1/jobs/${jobId}`, {
      status: 'working',
    });
    await axios.put(`${API_URL}/api/v1/jobs/${jobId}`, {
      status: 'complete',
    });
  });

  await test('Generate invoice from job', async () => {
    const response = await axios.post(`${API_URL}/api/v1/invoices/jobs/${jobId}/generate-invoice`, {
      useQuote: false,
    });
    invoiceId = response.data.data.id;
    if (!invoiceId) {
      throw new Error('Invoice ID not returned');
    }
    if (!response.data.data.invoiceNumber) {
      throw new Error('Invoice number not generated');
    }
  });

  await test('Get invoice by ID', async () => {
    const response = await axios.get(`${API_URL}/api/v1/invoices/${invoiceId}`);
    if (response.data.data.jobId !== jobId) {
      throw new Error('Invoice job mismatch');
    }
  });

  // ============================================
  // Phase 10: Payments
  // ============================================
  await test('Record customer payment', async () => {
    if (!invoiceId) {
      throw new Error('Invoice ID not available (previous test may have failed)');
    }
    
    const invoiceResponse = await axios.get(`${API_URL}/api/v1/invoices/${invoiceId}`);
    const invoiceTotal = parseFloat(invoiceResponse.data.data.total.toString());

    const response = await axios.post(`${API_URL}/api/v1/payments/customer`, {
      invoiceId: invoiceId,
      amount: invoiceTotal,
      paymentMethod: 'check',
      paymentDate: new Date().toISOString(),
      notes: 'E2E test payment',
    });
    if (!response.data.data || !response.data.data.id) {
      throw new Error('Payment ID not returned');
    }
  });

  await test('Get cash flow data', async () => {
    const response = await axios.get(`${API_URL}/api/v1/payments/cash-flow`);
    const data = response.data.data;
    if (!data || (typeof data.totalRevenue !== 'number' && typeof data.totalRevenue !== 'undefined')) {
      throw new Error('Cash flow data invalid');
    }
  });

  // ============================================
  // Phase 11: Compliance
  // ============================================
  await test('List compliance items', async () => {
    const response = await axios.get(`${API_URL}/api/v1/compliance`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Compliance items is not an array');
    }
  });

  await test('Get upcoming compliance items', async () => {
    const response = await axios.get(`${API_URL}/api/v1/compliance/upcoming`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Upcoming compliance items is not an array');
    }
  });

  // ============================================
  // Phase 12: Suppliers
  // ============================================
  await test('List suppliers', async () => {
    const response = await axios.get(`${API_URL}/api/v1/suppliers`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Suppliers list is not an array');
    }
  });

  // ============================================
  // Phase 13: Scheduling
  // ============================================
  await test('Get upcoming scheduled jobs', async () => {
    const response = await axios.get(`${API_URL}/api/v1/scheduling/upcoming`);
    if (!Array.isArray(response.data.data)) {
      throw new Error('Upcoming jobs is not an array');
    }
  });

  // ============================================
  // Phase 14: API Versioning
  // ============================================
  await test('Test API versioning (v1)', async () => {
    const response = await axios.get(`${API_URL}/api/v1/customers/${customerId}`);
    if (!response.data.data) {
      throw new Error('v1 API not working');
    }
  });

  await test('Test backward compatibility (/api)', async () => {
    const response = await axios.get(`${API_URL}/api/customers/${customerId}`);
    if (!response.data.data) {
      throw new Error('Legacy API not working');
    }
  });

  // ============================================
  // Phase 15: Mobile Optimization
  // ============================================
  await test('Test mobile field selection', async () => {
    const response = await axios.get(
      `${API_URL}/api/v1/customers/${customerId}?fields=id,name,phone`,
      {
        headers: {
          'User-Agent': 'Mobile',
        },
      }
    );
    const data = response.data.data;
    if (!data.id || !data.name) {
      throw new Error('Field selection not working');
    }
  });

  // ============================================
  // Summary
  // ============================================
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Summary\n');

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const totalDuration = results.reduce((sum, r) => sum + (r.duration || 0), 0);

  console.log(`Total Tests: ${results.length}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`⏱️  Total Duration: ${totalDuration}ms`);
  console.log(`📈 Average Duration: ${Math.round(totalDuration / results.length)}ms\n`);

  if (failed > 0) {
    console.log('Failed Tests:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  ❌ ${r.name}: ${r.error}`);
    });
    console.log('');
  }

  // Cleanup
  console.log('🧹 Cleanup (optional - uncomment to delete test data):');
  if (jobId) {
    console.log(`  DELETE ${API_URL}/api/v1/jobs/${jobId}`);
  }
  if (customerId) {
    console.log(`  DELETE ${API_URL}/api/v1/customers/${customerId}`);
  }
  if (bankAccountId) {
    console.log(`  DELETE ${API_URL}/api/v1/employee-bank-accounts/${bankAccountId}`);
  }
  if (payrollRunId) {
    console.log(`  Note: Payroll run ${payrollRunId} may require manual cleanup`);
  }
  if (apiKey) {
    console.log(`  DELETE ${API_URL}/api/api-keys/<key-id>`);
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
runE2ETests().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

