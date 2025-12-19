# Comprehensive Testing Guide

This document provides a comprehensive guide to testing across all parts of the Service Department Management System.

## Overview

The project has three main applications:
1. **Backend API** (Node.js/Express/TypeScript)
2. **Admin Dashboard** (React/Electron)
3. **Mobile App** (React Native/Expo/TypeScript)

Each application has its own testing setup and requirements.

---

## Backend API Testing

### Setup

```bash
cd backend
npm install --save-dev jest @types/jest ts-jest supertest @types/supertest
```

### Running Tests

```bash
npm test              # Run all tests
npm run test:watch   # Watch mode
npm run test:coverage # With coverage
```

### Test Structure

- **Unit Tests**: `src/__tests__/services/`, `src/__tests__/utils/`, `src/__tests__/middleware/`
- **Integration Tests**: `src/__tests__/routes/`

### Coverage

- **Services**: 80%+ (✅ 100% achieved)
- **Routes**: 70%+ (✅ 100% achieved)
- **Middleware**: 90%+ (✅ 100% achieved)
- **Utils**: 85%+ (✅ 100% achieved)

### Key Testing Patterns

#### Service Tests

```typescript
import { prisma } from '../../lib/prisma';
import { customerService } from '../../services/customerService';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    customer: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

describe('customerService', () => {
  it('creates a customer', async () => {
    const data = { name: 'Test Customer' };
    (prisma.customer.create as jest.Mock).mockResolvedValue({
      id: '1',
      ...data,
    });

    const result = await customerService.createCustomer(data);
    expect(result.name).toBe('Test Customer');
  });
});
```

#### Route Integration Tests

```typescript
import request from 'supertest';
import app from '../../index';

describe('GET /api/v1/customers', () => {
  it('returns customers', async () => {
    const response = await request(app)
      .get('/api/v1/customers')
      .set('x-api-key', 'test-key')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
});
```

---

## Admin Dashboard Testing

### Setup

```bash
cd admin-app
npm install --save-dev \
  @testing-library/react \
  @testing-library/jest-dom \
  @testing-library/user-event \
  jest \
  babel-jest \
  identity-obj-proxy
```

### Running Tests

```bash
npm test              # Run all tests
npm run test:watch   # Watch mode
npm run test:coverage # With coverage
```

### Test Structure

- **Component Tests**: `src/__tests__/components/`
- **Service Tests**: `src/__tests__/services/`
- **Test Utilities**: `src/__tests__/utils/`

### Coverage Goals

- **Components**: 70%+
- **Services**: 80%+
- **Utils**: 85%+

### Key Testing Patterns

#### Component Tests

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorState from '../../components/ErrorState';

describe('ErrorState', () => {
  it('calls onRetry when button is clicked', () => {
    const onRetry = jest.fn();
    render(<ErrorState onRetry={onRetry} />);
    
    fireEvent.click(screen.getByText('Try Again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
```

#### Service Tests

```javascript
import { notificationService } from '../../services/notificationService';

describe('notificationService', () => {
  it('shows notification', () => {
    const listener = jest.fn();
    notificationService.subscribe(listener);
    
    notificationService.show({ message: 'Test' });
    expect(listener).toHaveBeenCalled();
  });
});
```

---

## Mobile App Testing

### Setup

```bash
cd mobile
npm install --save-dev \
  @testing-library/react-native \
  @testing-library/jest-native \
  jest \
  ts-jest \
  react-test-renderer
```

### Running Tests

```bash
npm test              # Run all tests
npm run test:watch   # Watch mode
npm run test:coverage # With coverage
```

### Test Structure

- **Component Tests**: `src/__tests__/components/`
- **Service Tests**: `src/__tests__/services/`
- **Test Utilities**: `src/__tests__/utils/`

### Coverage Goals

- **Components**: 70%+
- **Services**: 80%+
- **Utils**: 85%+

### Key Testing Patterns

#### Component Tests

```tsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { ErrorState } from '../../components/ErrorState';

describe('ErrorState', () => {
  it('calls onRetry when button is pressed', () => {
    const onRetry = jest.fn();
    render(<ErrorState onRetry={onRetry} />);
    
    fireEvent.press(screen.getByText('Try Again'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
```

#### Service Tests with Offline Support

```typescript
import { jobService } from '../../services/jobService';
import apiClient from '../../config/api';
import { localStorageService } from '../../services/localStorageService';

jest.mock('../../config/api');
jest.mock('../../services/localStorageService');

describe('jobService', () => {
  it('falls back to cached data when offline', async () => {
    (apiClient.get as jest.Mock).mockRejectedValueOnce(
      new Error('Network error')
    );
    (localStorageService.getJobs as jest.Mock).mockResolvedValueOnce([
      { id: '1', jobNumber: 'JOB-001' }
    ]);

    const result = await jobService.getJobs();
    expect(result).toHaveLength(1);
  });
});
```

---

## Common Testing Patterns

### 1. Arrange-Act-Assert

```typescript
it('should do something', () => {
  // Arrange - Set up test data
  const data = { name: 'Test' };
  
  // Act - Perform the action
  const result = functionUnderTest(data);
  
  // Assert - Verify the result
  expect(result).toBe(expected);
});
```

### 2. Mocking External Dependencies

```typescript
// Mock API calls
jest.mock('../config/api');

// Mock database
jest.mock('../lib/prisma', () => ({
  prisma: {
    customer: {
      findMany: jest.fn(),
    },
  },
}));

// Mock storage
jest.mock('@react-native-async-storage/async-storage');
```

### 3. Testing Async Operations

```typescript
it('handles async operations', async () => {
  const promise = someAsyncFunction();
  await expect(promise).resolves.toEqual(expected);
});
```

### 4. Testing Error Cases

```typescript
it('handles errors gracefully', async () => {
  (apiClient.get as jest.Mock).mockRejectedValueOnce(
    new Error('Network error')
  );

  await expect(service.getData()).rejects.toThrow('Network error');
});
```

### 5. Testing Edge Cases

```typescript
it('handles empty data', () => {
  const result = processData([]);
  expect(result).toEqual([]);
});

it('handles null values', () => {
  const result = processData(null);
  expect(result).toBeNull();
});
```

---

## Test Coverage Reports

### Viewing Coverage

```bash
# Backend
cd backend && npm run test:coverage

# Admin App
cd admin-app && npm run test:coverage

# Mobile App
cd mobile && npm run test:coverage
```

Coverage reports are generated in `coverage/` directories.

### Coverage Thresholds

Each application has coverage thresholds defined in `jest.config.js`:
- **Backend**: 80%+ for services, 70%+ for routes
- **Admin App**: 50%+ (increasing to 70%+)
- **Mobile App**: 50%+ (increasing to 70%+)

---

## CI/CD Integration

Tests run automatically on:
- Pull requests
- Commits to main branch
- Scheduled nightly runs

### GitHub Actions

See `.github/workflows/` for test automation:
- `test-backend.yml` - Backend tests
- `test-admin-app.yml` - Admin app tests (when added)
- `test-mobile-app.yml` - Mobile app tests (when added)

---

## Best Practices

1. **Write Tests First (TDD)**
   - Write tests before implementation
   - Red-Green-Refactor cycle

2. **Test Behavior, Not Implementation**
   - Focus on what the code does, not how
   - Test user-visible behavior

3. **Keep Tests Isolated**
   - Each test should be independent
   - Use `beforeEach`/`afterEach` for setup/cleanup

4. **Use Descriptive Names**
   - Test names should clearly describe what is being tested
   - Use "it should..." format

5. **Mock External Dependencies**
   - Mock API calls, databases, storage
   - Keep tests fast and reliable

6. **Test Edge Cases**
   - Empty states, null values, errors
   - Boundary conditions

7. **Maintain Test Coverage**
   - Aim for high coverage but focus on quality
   - Cover critical paths first

---

## Troubleshooting

### Tests Not Running

1. Check dependencies are installed
2. Verify Jest configuration
3. Check for syntax errors

### Mock Issues

1. Ensure mocks are set up correctly
2. Reset mocks in `beforeEach`
3. Verify mock implementations match actual APIs

### Coverage Issues

1. Check file exclusions in `jest.config.js`
2. Verify test patterns match files
3. Ensure all code paths are tested

---

## Resources

- [Jest Documentation](https://jestjs.io/)
- [React Testing Library](https://testing-library.com/react)
- [React Native Testing Library](https://callstack.github.io/react-native-testing-library/)
- [Supertest](https://github.com/visionmedia/supertest)

---

## Current Status

### Backend API
- ✅ **100%** service coverage (36/36 services)
- ✅ **100%** route coverage (35/35 routes)
- ✅ **100%** middleware coverage (6/6 files)
- ✅ **100%** utils coverage (2/2 files)

### Admin Dashboard
- ✅ Component tests: 6 files (43+ test cases)
- ✅ Service tests: 4 files (comprehensive)

### Mobile App
- ✅ Component tests: 4 files (20+ test cases)
- ✅ Service tests: 5 files (comprehensive)

---

## Next Steps

1. **E2E Tests**: Add end-to-end tests for critical workflows
2. **Navigation Tests**: Test navigation flows in mobile app
3. **Integration Tests**: Test cross-component interactions
4. **Performance Tests**: Test performance under load
5. **Accessibility Tests**: Test WCAG compliance

