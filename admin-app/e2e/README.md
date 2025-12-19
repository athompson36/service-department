# E2E Tests for Admin App

## Setup

1. Install dependencies:
```bash
npm install --save-dev @playwright/test playwright
npx playwright install
```

2. Set environment variables:
```bash
export TEST_API_KEY=your-test-api-key
export BASE_URL=http://localhost:3000
```

## Running Tests

### Run all tests
```bash
npx playwright test
```

### Run specific test file
```bash
npx playwright test e2e/customer-workflow.spec.js
```

### Run in UI mode (interactive)
```bash
npx playwright test --ui
```

### Run in headed mode (see browser)
```bash
npx playwright test --headed
```

### Run in debug mode
```bash
npx playwright test --debug
```

## Test Files

- `customer-workflow.spec.js` - Customer management workflow
- `job-workflow.spec.js` - Job management workflow
- `invoice-workflow.spec.js` - Invoice generation and payment workflow
- `auth-workflow.spec.js` - Authentication and session management

## Test Data

Tests create and clean up their own test data. Ensure you have:
- A valid test API key
- Test database configured
- Backend server running

## CI/CD Integration

Tests run automatically in CI/CD pipeline. See `.github/workflows/e2e-tests.yml` for configuration.

## Debugging

1. Use `--debug` flag to step through tests
2. Check `test-results/` for screenshots and videos on failure
3. Use `page.pause()` in tests to interact with browser
4. Check Playwright trace viewer: `npx playwright show-trace trace.zip`

