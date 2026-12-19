/**
 * Test Setup
 * 
 * Global test configuration and setup
 */

// Mock environment variables for tests
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/test_db';
process.env.PORT = '4001';
process.env.LOG_LEVEL = 'ERROR'; // Suppress logs during tests
process.env.ENABLE_FILE_LOGGING = 'false';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-must-be-at-least-32-chars-long';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'test-encryption-key-must-be-at-least-32-chars';

// Mock Sentry to prevent errors during tests
jest.mock('../utils/errorTracking', () => ({
  initializeErrorTracking: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  setUserContext: jest.fn(),
  clearUserContext: jest.fn(),
  addBreadcrumb: jest.fn(),
  withTransaction: jest.fn((name, op, fn) => fn()),
}));

// Global test timeout
jest.setTimeout(30000); // 30 seconds

// Clean up after all tests
afterAll(async () => {
  // Close any open handles
  await new Promise(resolve => setTimeout(resolve, 100));
});
