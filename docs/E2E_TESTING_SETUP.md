# End-to-End (E2E) Testing Setup Guide

This document provides guidance for setting up E2E testing for the Service Department Management System.

## Overview

E2E tests verify complete user workflows across all application layers (frontend, backend, database). They simulate real user interactions and test the entire system as a whole.

## Testing Tools

### Admin App (Electron)

**Recommended: Playwright**

- Cross-platform support (Windows, macOS, Linux)
- Electron support via `playwright-electron`
- Fast and reliable
- Good debugging tools

**Alternative: Spectron (deprecated) or Electron Test Utils**

### Mobile App (React Native)

**Recommended: Detox**

- Native mobile app testing
- iOS and Android support
- Fast execution
- Good React Native integration

**Alternative: Appium or Maestro**

### Backend API

**Recommended: Supertest + Jest**

- Already integrated
- Fast execution
- Good for API-level E2E tests

## Admin App E2E Setup (Playwright)

### Installation

```bash
cd admin-app
npm install --save-dev @playwright/test playwright
npx playwright install
```

### Configuration

Create `playwright.config.js`:

```javascript
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

### Example Test

```javascript
// e2e/customer-workflow.spec.js
const { test, expect } = require('@playwright/test');

test.describe('Customer Management Workflow', () => {
  test('should create, view, edit, and delete a customer', async ({ page }) => {
    // Navigate to customers page
    await page.goto('/customers');
    
    // Click create customer button
    await page.click('button:has-text("Create Customer")');
    
    // Fill in customer form
    await page.fill('input[name="name"]', 'Test Customer');
    await page.fill('input[name="primaryEmail"]', 'test@example.com');
    await page.fill('input[name="primaryPhone"]', '555-1234');
    
    // Submit form
    await page.click('button:has-text("Save")');
    
    // Verify customer appears in list
    await expect(page.locator('text=Test Customer')).toBeVisible();
    
    // Click on customer to view details
    await page.click('text=Test Customer');
    
    // Verify customer details
    await expect(page.locator('text=test@example.com')).toBeVisible();
    
    // Edit customer
    await page.click('button:has-text("Edit")');
    await page.fill('input[name="name"]', 'Updated Customer');
    await page.click('button:has-text("Save")');
    
    // Verify update
    await expect(page.locator('text=Updated Customer')).toBeVisible();
    
    // Delete customer
    await page.click('button:has-text("Delete")');
    await page.click('button:has-text("Confirm")');
    
    // Verify deletion
    await expect(page.locator('text=Updated Customer')).not.toBeVisible();
  });
});
```

### Running Tests

```bash
# Run all E2E tests
npx playwright test

# Run in UI mode
npx playwright test --ui

# Run specific test
npx playwright test customer-workflow

# Debug mode
npx playwright test --debug
```

## Mobile App E2E Setup (Detox)

### Installation

```bash
cd mobile
npm install --save-dev detox jest-circus
```

### Configuration

Create `.detoxrc.js`:

```javascript
module.exports = {
  testRunner: {
    args: {
      '$0': 'jest',
      config: 'e2e/jest.config.js'
    },
    jest: {
      setupTimeout: 120000
    }
  },
  apps: {
    'ios.debug': {
      type: 'ios.app',
      binaryPath: 'ios/build/Build/Products/Debug-iphonesimulator/ServiceDepartment.app',
      build: 'xcodebuild -workspace ios/ServiceDepartment.xcworkspace -scheme ServiceDepartment -configuration Debug -sdk iphonesimulator -derivedDataPath ios/build'
    },
    'android.debug': {
      type: 'android.apk',
      binaryPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
      build: 'cd android && ./gradlew assembleDebug assembleAndroidTest -DtestBuildType=debug',
      reversePorts: [8081]
    }
  },
  devices: {
    simulator: {
      type: 'ios.simulator',
      device: {
        type: 'iPhone 14'
      }
    },
    emulator: {
      type: 'android.emulator',
      device: {
        avdName: 'Pixel_5_API_31'
      }
    }
  },
  configurations: {
    'ios.sim.debug': {
      device: 'simulator',
      app: 'ios.debug'
    },
    'android.emu.debug': {
      device: 'emulator',
      app: 'android.debug'
    }
  }
};
```

### Example Test

```javascript
// e2e/customer-workflow.e2e.js
describe('Customer Management Workflow', () => {
  beforeAll(async () => {
    await device.launchApp();
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  it('should create, view, edit, and delete a customer', async () => {
    // Navigate to customers
    await element(by.id('customers-tab')).tap();
    
    // Create customer
    await element(by.id('create-customer-button')).tap();
    
    // Fill form
    await element(by.id('customer-name-input')).typeText('Test Customer');
    await element(by.id('customer-email-input')).typeText('test@example.com');
    await element(by.id('customer-phone-input')).typeText('555-1234');
    
    // Save
    await element(by.id('save-button')).tap();
    
    // Verify customer appears
    await expect(element(by.text('Test Customer'))).toBeVisible();
    
    // View details
    await element(by.text('Test Customer')).tap();
    
    // Verify details
    await expect(element(by.text('test@example.com'))).toBeVisible();
    
    // Edit
    await element(by.id('edit-button')).tap();
    await element(by.id('customer-name-input')).clearText();
    await element(by.id('customer-name-input')).typeText('Updated Customer');
    await element(by.id('save-button')).tap();
    
    // Verify update
    await expect(element(by.text('Updated Customer'))).toBeVisible();
    
    // Delete
    await element(by.id('delete-button')).tap();
    await element(by.id('confirm-delete-button')).tap();
    
    // Verify deletion
    await expect(element(by.text('Updated Customer'))).not.toBeVisible();
  });
});
```

### Running Tests

```bash
# Build and run iOS tests
detox build --configuration ios.sim.debug
detox test --configuration ios.sim.debug

# Build and run Android tests
detox build --configuration android.emu.debug
detox test --configuration android.emu.debug
```

## Critical Workflows to Test

### Admin App

1. **Customer Management**
   - Create customer
   - View customer details
   - Edit customer
   - Delete customer
   - Search/filter customers

2. **Job Management**
   - Create job
   - Assign job to customer
   - Update job status
   - Add materials to job
   - Generate quote from job

3. **Invoice Workflow**
   - Generate invoice from job
   - Send invoice to customer
   - Record payment
   - View payment history

4. **Authentication**
   - Login with API key
   - Logout
   - Session persistence

### Mobile App

1. **Job Management**
   - View jobs list
   - Create new job
   - Update job status
   - Add materials
   - Upload photos

2. **Customer Management**
   - View customers
   - Create customer
   - View customer details
   - Edit customer

3. **Offline Functionality**
   - Create job offline
   - Sync when online
   - View cached data

4. **Push Notifications**
   - Receive notification
   - Navigate from notification
   - Handle notification actions

## Best Practices

1. **Test Critical Paths First**
   - Focus on most important user workflows
   - Test happy paths and common error cases

2. **Keep Tests Independent**
   - Each test should be able to run alone
   - Use setup/teardown for test data

3. **Use Page Object Model**
   - Create reusable page objects
   - Reduce test maintenance

4. **Test Data Management**
   - Use test fixtures
   - Clean up after tests
   - Use unique test data

5. **Parallel Execution**
   - Run tests in parallel when possible
   - Use test sharding for CI/CD

6. **Debugging**
   - Use screenshots/videos on failure
   - Add meaningful test descriptions
   - Use wait strategies appropriately

## CI/CD Integration

### GitHub Actions Example

```yaml
name: E2E Tests

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  e2e-admin:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: cd admin-app && npm install
      - run: cd admin-app && npx playwright install
      - run: cd admin-app && npx playwright test
      - uses: actions/upload-artifact@v3
        if: always()
        with:
          name: playwright-report
          path: admin-app/playwright-report/

  e2e-mobile:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: cd mobile && npm install
      - run: cd mobile && detox build --configuration ios.sim.debug
      - run: cd mobile && detox test --configuration ios.sim.debug
```

## Troubleshooting

### Admin App

**Tests fail to find elements:**
- Check if app is running
- Verify selectors are correct
- Add wait strategies

**Electron-specific issues:**
- Use `playwright-electron` for Electron apps
- Configure Electron-specific settings

### Mobile App

**Tests fail on simulator/emulator:**
- Ensure simulator/emulator is running
- Check device configuration
- Verify app is built correctly

**Flaky tests:**
- Add proper wait strategies
- Use `waitFor` instead of `sleep`
- Increase timeouts if needed

## Resources

- [Playwright Documentation](https://playwright.dev/)
- [Detox Documentation](https://wix.github.io/Detox/)
- [E2E Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)

