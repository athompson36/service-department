# Admin App Testing Guide

This document describes the testing setup and guidelines for the Admin App.

## Setup

### Install Dependencies

```bash
npm install --save-dev \
  @testing-library/react \
  @testing-library/jest-dom \
  @testing-library/user-event \
  jest \
  babel-jest \
  identity-obj-proxy \
  @babel/preset-env \
  @babel/preset-react
```

### Configuration

The testing setup is configured in:
- `jest.config.js` - Jest configuration
- `src/__tests__/setup.js` - Test setup and global mocks

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Test Structure

### Component Tests

Component tests are located in `src/__tests__/components/` and test:
- Rendering with different props
- User interactions (clicks, form inputs)
- Error states
- Loading states
- Edge cases

**Example:**
```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorState from '../../components/ErrorState';

describe('ErrorState', () => {
  it('renders error message', () => {
    render(<ErrorState message="Test error" />);
    expect(screen.getByText('Test error')).toBeInTheDocument();
  });
});
```

### Service Tests

Service tests are located in `src/__tests__/services/` and test:
- Service methods
- API interactions
- State management
- Error handling

**Example:**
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

## Test Utilities

### testHelpers.js

Provides utility functions for testing:
- `mockApiResponse(data, status)` - Mock API responses
- `mockApiError(message, status)` - Mock API errors
- `createMockCustomer(overrides)` - Create mock customer data
- `createMockJob(overrides)` - Create mock job data
- `createMockInvoice(overrides)` - Create mock invoice data
- `waitForAsync()` - Wait for async updates

## Best Practices

1. **Test Behavior, Not Implementation**
   - Focus on what the component does, not how it does it
   - Test user-visible behavior

2. **Use Descriptive Test Names**
   - Test names should clearly describe what is being tested
   - Use "it should..." format

3. **Arrange-Act-Assert Pattern**
   ```javascript
   it('should do something', () => {
     // Arrange - Set up test data
     const data = { name: 'Test' };
     
     // Act - Perform the action
     const result = functionUnderTest(data);
     
     // Assert - Verify the result
     expect(result).toBe(expected);
   });
   ```

4. **Mock External Dependencies**
   - Mock API calls
   - Mock localStorage
   - Mock Electron APIs

5. **Test Edge Cases**
   - Empty states
   - Error states
   - Loading states
   - Invalid inputs

6. **Keep Tests Isolated**
   - Each test should be independent
   - Use `beforeEach` and `afterEach` for cleanup

## Coverage Goals

- **Components**: 70%+ coverage
- **Services**: 80%+ coverage
- **Utils**: 85%+ coverage

## Current Test Coverage

- ✅ ErrorState component (8 tests)
- ✅ EmptyState component (10 tests)
- ✅ BulkActionsBar component (9 tests)
- ✅ Modal component (7 tests)
- ✅ FormField component (9 tests)
- ✅ LoadingState component (3 tests)
- ✅ NotificationService (comprehensive)
- ✅ ThemeService (comprehensive)
- ✅ ExportService (comprehensive)
- ✅ apiService (existing)

## Future Test Additions

- Page component tests (CustomersPage, JobsPage, etc.)
- Complex component tests (DashboardPage, ReportsPage)
- E2E tests for critical workflows
- Electron-specific tests (IPC communication, window management)

## Troubleshooting

### Tests Not Running

1. Check that dependencies are installed
2. Verify Jest configuration
3. Check for syntax errors in test files

### Mock Issues

1. Ensure mocks are set up in `setup.js`
2. Check that mocks are reset in `beforeEach`
3. Verify mock implementations match actual APIs

### Coverage Issues

1. Check that files are not excluded in `jest.config.js`
2. Verify test files match the pattern in `testMatch`
3. Ensure all code paths are tested

