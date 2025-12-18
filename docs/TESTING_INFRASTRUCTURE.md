# Testing Infrastructure Guide

This guide explains the testing infrastructure setup for the Service Department Management System.

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Test Structure](#test-structure)
3. [Running Tests](#running-tests)
4. [Writing Tests](#writing-tests)
5. [Test Utilities](#test-utilities)
6. [CI/CD Integration](#cicd-integration)
7. [Coverage Goals](#coverage-goals)

---

## 🎯 Overview

The testing infrastructure uses:
- **Jest** - Test runner and assertion library
- **Supertest** - HTTP assertion library for API testing
- **TypeScript** - Type-safe test code
- **Prisma Mock** - Database mocking for unit tests

### Test Types

1. **Unit Tests** - Test individual functions and utilities
2. **Integration Tests** - Test API endpoints end-to-end
3. **Service Tests** - Test business logic in services
4. **Middleware Tests** - Test Express middleware

---

## 📁 Test Structure

```
backend/src/__tests__/
├── setup.ts                 # Global test setup
├── utils/
│   ├── testHelpers.ts       # Test helper functions
│   ├── mockFactories.ts     # Mock data factories
│   └── prismaMock.ts        # Prisma client mocks
├── unit/
│   └── utils/
│       ├── validation.test.ts
│       └── errors.test.ts
├── integration/
│   └── customers.test.ts
├── services/
│   ├── quoteService.test.ts
│   └── invoiceService.test.ts
└── middleware/
    └── auth.test.ts
```

---

## 🚀 Running Tests

### All Tests

```bash
cd backend
npm test
```

### Watch Mode

```bash
npm run test:watch
```

### Coverage Report

```bash
npm run test:coverage
```

This generates:
- Text report in terminal
- HTML report in `coverage/index.html`
- LCOV report in `coverage/lcov.info`

### Integration Tests Only

```bash
npm run test:integration
```

---

## ✍️ Writing Tests

### Unit Test Example

```typescript
import { validateEmail } from '../../utils/validation';

describe('validateEmail', () => {
  it('should validate correct email addresses', () => {
    expect(validateEmail('test@example.com')).toBe(true);
  });

  it('should reject invalid email addresses', () => {
    expect(validateEmail('invalid')).toBe(false);
  });
});
```

### Integration Test Example

```typescript
import request from 'supertest';
import express from 'express';
import { customersRouter } from '../../routes/customers';
import { createMockCustomer } from '../utils/mockFactories';

const app = express();
app.use(express.json());
app.use('/api/customers', customersRouter);

describe('Customer API', () => {
  it('should create a customer', async () => {
    const mockCustomer = createMockCustomer();
    
    const response = await request(app)
      .post('/api/customers')
      .send(mockCustomer)
      .expect(201);

    expect(response.body.data).toHaveProperty('id');
    expect(response.body.data.name).toBe(mockCustomer.name);
  });
});
```

### Service Test Example

```typescript
import { calculateQuoteTotal } from '../../services/quoteService';
import prisma from '../../lib/prisma';
import { createMockJob, createMockPart } from '../utils/mockFactories';

jest.mock('../../lib/prisma');

describe('QuoteService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate quote total correctly', async () => {
    const mockJob = createMockJob();
    const mockParts = [createMockPart({ price: 10.00 })];

    (prisma.job.findUnique as jest.Mock).mockResolvedValue(mockJob);
    (prisma.part.findMany as jest.Mock).mockResolvedValue(mockParts);

    const total = await calculateQuoteTotal(mockJob.id);
    
    expect(total).toBeGreaterThan(0);
  });
});
```

---

## 🛠️ Test Utilities

### Mock Factories

Create mock data easily:

```typescript
import { createMockCustomer, createMockJob } from '../utils/mockFactories';

const customer = createMockCustomer({ name: 'Custom Name' });
const job = createMockJob({ customerId: customer.id });
```

### Test Helpers

```typescript
import {
  createMockRequest,
  createMockResponse,
  createMockAuthenticatedRequest,
  expectErrorResponse,
  expectSuccessResponse,
} from '../utils/testHelpers';

const req = createMockRequest({ body: { name: 'Test' } });
const res = createMockResponse();
const authReq = createMockAuthenticatedRequest({ id: 'user-1' });
```

### Prisma Mock

```typescript
import { createMockPrismaClient, resetPrismaMocks } from '../utils/prismaMock';

const mockPrisma = createMockPrismaClient();

beforeEach(() => {
  resetPrismaMocks(mockPrisma);
});
```

---

## 🔄 CI/CD Integration

Tests run automatically on:
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop`

### GitHub Actions Workflow

The workflow (`.github/workflows/test.yml`) includes:
- Backend tests with PostgreSQL service
- Admin app tests
- Mobile app tests
- Coverage reporting to Codecov

### Local CI Simulation

```bash
# Run all tests as CI would
npm test
npm run test:coverage
```

---

## 📊 Coverage Goals

### Current Targets

- **Global**: 70% lines, 70% functions, 60% branches
- **Utils**: 85% lines, 85% functions, 80% branches
- **Middleware**: 90% lines, 90% functions, 85% branches
- **Services**: 80% lines, 80% functions, 75% branches
- **Routes**: 70% lines, 70% functions, 65% branches

### Viewing Coverage

```bash
# Generate coverage report
npm run test:coverage

# Open HTML report
open coverage/index.html
```

---

## 🧪 Test Database

### Setup

Tests use a separate test database. Configure via environment variable:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/test_db
```

### Migrations

Run migrations before tests:

```bash
npx prisma migrate deploy
```

Or use the test setup script to handle this automatically.

---

## 📝 Best Practices

1. **Isolation**: Each test should be independent
2. **Mocking**: Mock external dependencies (database, APIs)
3. **Cleanup**: Clean up test data after tests
4. **Naming**: Use descriptive test names
5. **Structure**: Follow AAA pattern (Arrange, Act, Assert)

### Example

```typescript
describe('CustomerService', () => {
  describe('createCustomer', () => {
    it('should create a customer with valid data', async () => {
      // Arrange
      const customerData = createMockCustomer();
      (prisma.customer.create as jest.Mock).mockResolvedValue(customerData);

      // Act
      const result = await createCustomer(customerData);

      // Assert
      expect(result).toEqual(customerData);
      expect(prisma.customer.create).toHaveBeenCalledWith({
        data: customerData,
      });
    });
  });
});
```

---

## 🐛 Debugging Tests

### Run Single Test File

```bash
npm test -- customers.test.ts
```

### Run Tests Matching Pattern

```bash
npm test -- --testNamePattern="should create"
```

### Debug Mode

```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

---

## 📚 Additional Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [Testing Best Practices](https://github.com/goldbergyoni/javascript-testing-best-practices)

---

**Last Updated**: December 18, 2025

