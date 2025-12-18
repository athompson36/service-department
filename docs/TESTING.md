# Testing Guide

## Test Structure

```
backend/
  src/
    __tests__/
      setup.ts              # Test configuration
      services/              # Unit tests for services
        quoteService.test.ts
        invoiceService.test.ts
      middleware/           # Middleware tests
        auth.test.ts
      integration/          # Integration tests
        customers.test.ts
```

## Running Tests

### All Tests
```bash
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

### Integration Tests Only
```bash
npm run test:integration
```

## Test Database

Tests use a separate test database. Set `TEST_DATABASE_URL` in your environment:

```bash
TEST_DATABASE_URL=postgresql://user:password@localhost:5432/test_db
```

## Writing Tests

### Unit Tests

Test individual service functions with mocked dependencies:

```typescript
import { calculateQuote } from '../../services/quoteService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma');

describe('QuoteService', () => {
  it('should calculate quote correctly', async () => {
    // Mock Prisma calls
    (prisma.job.findUnique as jest.Mock).mockResolvedValue({...});
    
    const result = await calculateQuote('job-id');
    expect(result.total).toBeGreaterThan(0);
  });
});
```

### Integration Tests

Test API endpoints end-to-end:

```typescript
import request from 'supertest';
import app from '../../index';

describe('Customer API', () => {
  it('should create a customer', async () => {
    const response = await request(app)
      .post('/api/v1/customers')
      .send({ name: 'Test Customer' })
      .expect(201);
    
    expect(response.body.data.name).toBe('Test Customer');
  });
});
```

## Test Coverage Goals

- **Services**: 80%+ coverage
- **Routes**: 70%+ coverage
- **Middleware**: 90%+ coverage

## Continuous Integration

Tests should run automatically on:
- Pull requests
- Commits to main branch
- Before deployment










