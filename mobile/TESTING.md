# Mobile App Testing Guide

This document describes the testing setup and guidelines for the Mobile App.

## Setup

### Install Dependencies

```bash
npm install --save-dev \
  @testing-library/react-native \
  @testing-library/jest-native \
  jest \
  ts-jest \
  react-test-renderer \
  @types/jest
```

### Configuration

The testing setup is configured in:
- `jest.config.js` - Jest configuration
- `src/__tests__/setup.ts` - Test setup and global mocks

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
- User interactions (press events, gestures)
- Error states
- Loading states
- Edge cases

**Example:**
```tsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { ErrorState } from '../../components/ErrorState';

describe('ErrorState', () => {
  it('renders error message', () => {
    render(<ErrorState message="Test error" />);
    expect(screen.getByText('Test error')).toBeTruthy();
  });
});
```

### Service Tests

Service tests are located in `src/__tests__/services/` and test:
- Service methods
- API interactions
- Offline functionality
- Data synchronization
- Error handling

**Example:**
```typescript
import { jobService } from '../../services/jobService';
import apiClient from '../../config/api';

jest.mock('../../config/api');

describe('jobService', () => {
  it('fetches jobs from server', async () => {
    const mockJobs = [{ id: '1', jobNumber: 'JOB-001' }];
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { success: true, data: mockJobs },
    });

    const result = await jobService.getJobs();
    expect(result).toEqual(mockJobs);
  });
});
```

## Test Utilities

### setup.ts

Provides global mocks for:
- React Native modules
- React Navigation
- AsyncStorage
- Expo modules (AV, Image Picker, Notifications, Secure Store)
- Fetch API

## Best Practices

1. **Test Behavior, Not Implementation**
   - Focus on what the component does, not how it does it
   - Test user-visible behavior

2. **Use Descriptive Test Names**
   - Test names should clearly describe what is being tested
   - Use "it should..." format

3. **Arrange-Act-Assert Pattern**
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

4. **Mock External Dependencies**
   - Mock API calls
   - Mock AsyncStorage
   - Mock Expo modules
   - Mock React Navigation

5. **Test Edge Cases**
   - Empty states
   - Error states
   - Loading states
   - Offline states
   - Invalid inputs

6. **Keep Tests Isolated**
   - Each test should be independent
   - Use `beforeEach` and `afterEach` for cleanup

7. **Test Offline Functionality**
   - Test that services fall back to cached data
   - Test that sync queue works correctly
   - Test that offline indicators display correctly

## Coverage Goals

- **Components**: 70%+ coverage
- **Services**: 80%+ coverage
- **Utils**: 85%+ coverage

## Current Test Coverage

- ✅ ErrorState component (8 tests)
- ✅ EmptyState component (9 tests)
- ✅ OfflineIndicator component (3 tests)
- ✅ LoadingState component (3 tests)
- ✅ JobService (comprehensive)
- ✅ CustomerService (comprehensive)
- ✅ OfflineService (comprehensive)
- ✅ SyncService (comprehensive)
- ✅ TranscriptionService (existing)

## Future Test Additions

- Screen component tests (HomeScreen, JobsScreen, CustomersScreen, etc.)
- Navigation tests (route navigation, deep linking)
- Hook tests (usePushNotifications, useComplianceNotifications)
- E2E tests for core user flows
- Device-specific tests (iOS/Android platform differences)
- Integration tests for complex workflows

## Testing React Navigation

When testing components that use React Navigation:

```typescript
import { render } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';

const renderWithNavigation = (component: React.ReactElement) => {
  return render(
    <NavigationContainer>
      {component}
    </NavigationContainer>
  );
};
```

## Testing Async Operations

When testing async operations:

```typescript
it('handles async operations', async () => {
  const promise = someAsyncFunction();
  await expect(promise).resolves.toEqual(expected);
});
```

## Testing Offline Functionality

When testing offline functionality:

```typescript
it('falls back to cached data when offline', async () => {
  // Mock API failure
  (apiClient.get as jest.Mock).mockRejectedValueOnce(
    new Error('Network error')
  );
  
  // Mock cached data
  (localStorageService.getJobs as jest.Mock).mockResolvedValueOnce([
    { id: '1', jobNumber: 'JOB-001' }
  ]);

  const result = await jobService.getJobs();
  expect(result).toHaveLength(1);
});
```

## Troubleshooting

### Tests Not Running

1. Check that dependencies are installed
2. Verify Jest configuration
3. Check for syntax errors in test files

### Mock Issues

1. Ensure mocks are set up in `setup.ts`
2. Check that mocks are reset in `beforeEach`
3. Verify mock implementations match actual APIs

### Coverage Issues

1. Check that files are not excluded in `jest.config.js`
2. Verify test files match the pattern in `testMatch`
3. Ensure all code paths are tested

### React Native Specific Issues

1. Ensure `react-native` preset is configured in Jest
2. Check that React Native modules are properly mocked
3. Verify that `@testing-library/react-native` is used instead of `@testing-library/react`
