/**
 * Test Helpers
 * Utility functions for testing
 */

/**
 * Mock API response
 */
export function mockApiResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: async () => ({ success: true, data }),
    text: async () => JSON.stringify({ success: true, data }),
  };
}

/**
 * Mock API error response
 */
export function mockApiError(message, status = 500) {
  return {
    ok: false,
    status,
    statusText: 'Error',
    json: async () => ({ success: false, error: { message } }),
    text: async () => JSON.stringify({ success: false, error: { message } }),
  };
}

/**
 * Wait for async updates
 */
export function waitForAsync() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

/**
 * Create mock customer
 */
export function createMockCustomer(overrides = {}) {
  return {
    id: '1',
    name: 'Test Customer',
    primaryEmail: 'test@example.com',
    primaryPhone: '555-1234',
    ...overrides,
  };
}

/**
 * Create mock job
 */
export function createMockJob(overrides = {}) {
  return {
    id: '1',
    jobNumber: 'JOB-001',
    customerId: '1',
    status: 'scheduled',
    description: 'Test job',
    ...overrides,
  };
}

/**
 * Create mock invoice
 */
export function createMockInvoice(overrides = {}) {
  return {
    id: '1',
    invoiceNumber: 'INV-001',
    customerId: '1',
    jobId: '1',
    amount: 1000,
    status: 'pending',
    ...overrides,
  };
}
