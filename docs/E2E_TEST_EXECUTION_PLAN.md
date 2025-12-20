# End-to-End Test Execution Plan

## Overview

This document provides a systematic plan for running all E2E tests across the Service Department Management System. The plan covers backend API tests, admin app tests, and mobile app tests.

## Prerequisites

### 1. Environment Setup

```bash
# 1. Ensure all dependencies are installed
cd backend && npm install
cd ../admin-app && npm install
cd ../mobile && npm install

# 2. Set up environment variables
# Backend
export DATABASE_URL="postgresql://user:password@localhost:5432/service_department"
export ENCRYPTION_KEY="your-encryption-key"
export TEST_API_KEY="your-test-api-key"

# Admin App
export TEST_API_KEY="your-test-api-key"
export BASE_URL="http://localhost:4000"

# Mobile App
export TEST_API_KEY="your-test-api-key"
export API_URL="http://localhost:4000"
```

### 2. Database Setup

```bash
# Run migrations
cd backend
npm run db:migrate

# Generate Prisma client
npm run db:generate

# Seed test data (optional)
npm run db:seed
```

### 3. Start Services

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start admin app (if testing admin app)
cd admin-app
npm start

# Terminal 3: Start mobile app (if testing mobile app)
cd mobile
npm start
```

## Test Execution Plan

### Phase 1: Backend API E2E Tests

**Location:** `backend/scripts/e2e-test.ts`

**Execution:**
```bash
cd backend
ts-node scripts/e2e-test.ts
# Or with custom API URL:
ts-node scripts/e2e-test.ts --api-url http://localhost:4000
```

**Test Coverage:**
- ✅ Health check endpoint
- ✅ API documentation
- ✅ Customer management (CRUD)
- ✅ Job management (CRUD)
- ✅ Quote generation
- ✅ Invoice generation
- ✅ Payment processing
- ✅ Time tracking
- ✅ Employee management
- ✅ Payroll system (NEW)

**Expected Duration:** 5-10 minutes

**Success Criteria:**
- All tests pass
- No API errors
- Data persists correctly

---

### Phase 2: Backend Integration Tests

**Location:** `backend/src/__tests__/integration/`

**Execution:**
```bash
cd backend
npm run test:integration
```

**Test Files (35+ files):**
- `ai-agents.test.ts`
- `bank-accounts.test.ts`
- `billing-profiles.test.ts`
- `bookkeeping.test.ts`
- `calendar.test.ts`
- `compliance.test.ts`
- `compliance-scanner.test.ts`
- `cost-savings.test.ts`
- `customers.test.ts`
- `database-utilities.test.ts`
- `employees.test.ts`
- `emails.test.ts`
- `files.test.ts`
- `google.test.ts`
- `health.test.ts`
- `intake.test.ts`
- `invoices.test.ts`
- `jobs.test.ts`
- `legal-aid.test.ts`
- `master-ai.test.ts`
- `parts.test.ts`
- `payments.test.ts`
- `purchase-orders.test.ts`
- `quotes.test.ts`
- `quickbooks.test.ts`
- `receipts.test.ts`
- `scheduling.test.ts`
- `service-control.test.ts`
- `supplier-invoices.test.ts`
- `supplier-parts.test.ts`
- `suppliers.test.ts`
- `tax.test.ts`
- `transcription.test.ts`
- `users.test.ts`
- ✅ `payroll.test.ts` - Payroll workflow tests (created)
- ✅ `employee-bank-accounts.test.ts` - Bank account management tests (created)

**Expected Duration:** 15-20 minutes

**Success Criteria:**
- All integration tests pass
- Coverage > 75%

---

### Phase 3: Admin App E2E Tests (Playwright)

**Location:** `admin-app/e2e/`

**Prerequisites:**
```bash
cd admin-app
npm install --save-dev @playwright/test playwright
npx playwright install
```

**Execution:**
```bash
cd admin-app

# Run all tests
npx playwright test

# Run specific test file
npx playwright test e2e/customer-workflow.spec.js

# Run in UI mode (interactive)
npx playwright test --ui

# Run in headed mode (see browser)
npx playwright test --headed

# Run in debug mode
npx playwright test --debug
```

**Test Files:**
- `auth-workflow.spec.js` - Authentication and session management
- `customer-workflow.spec.js` - Customer management workflow
- `job-workflow.spec.js` - Job management workflow
- `invoice-workflow.spec.js` - Invoice generation and payment workflow
- ✅ `payroll-workflow.spec.js` - Payroll management workflow (created)

**Test Coverage:**
1. **Authentication Workflow**
   - Login with API key
   - Logout
   - Session persistence
   - Error handling

2. **Customer Management**
   - Create customer
   - View customer details
   - Edit customer
   - Delete customer
   - Search/filter customers

3. **Job Management**
   - Create job
   - Assign job to customer
   - Update job status
   - Add materials to job
   - Generate quote from job
   - Update labor rate

4. **Invoice Workflow**
   - Generate invoice from job
   - Send invoice to customer
   - Record payment
   - View payment history

5. **Payroll Workflow** ✅ **COMPLETE!**
   - ✅ View payroll runs
   - ✅ Create payroll run
   - ✅ Approve payroll
   - ✅ Process payments
   - ✅ View employee payroll history
   - ✅ Manage bank accounts
   - ✅ Update labor rates on jobs
   - ✅ View payroll summary in bookkeeping
   - ✅ View payroll tax summary in tax page

**Expected Duration:** 10-15 minutes

**Success Criteria:**
- All Playwright tests pass
- No browser errors
- UI interactions work correctly

---

### Phase 4: Mobile App E2E Tests (Detox)

**Location:** `mobile/e2e/`

**Prerequisites:**
```bash
cd mobile
npm install --save-dev detox jest-circus

# iOS setup
brew tap wix/brew
brew install applesimutils

# Android setup (if testing Android)
# Install Android Studio and SDK
```

**Execution:**
```bash
cd mobile

# Build and test iOS
detox build --configuration ios.sim.debug
detox test --configuration ios.sim.debug

# Build and test Android
detox build --configuration android.emu.debug
detox test --configuration android.emu.debug

# Run specific test file
detox test e2e/job-workflow.e2e.js --configuration ios.sim.debug
```

**Test Files:**
- `customer-workflow.e2e.js` - Customer management workflow
- `job-workflow.e2e.js` - Job management workflow
- `offline-workflow.e2e.js` - Offline functionality
- **NEW:** `payroll-workflow.e2e.js` (to be created)

**Test Coverage:**
1. **Job Management**
   - View jobs list
   - Create new job
   - Update job status
   - Add materials
   - Upload photos
   - Clock in/out

2. **Customer Management**
   - View customers
   - Create customer
   - View customer details
   - Edit customer

3. **Offline Functionality**
   - Create job offline
   - Sync when online
   - View cached data
   - Handle sync conflicts

4. **Time Tracking**
   - Clock in
   - Clock out
   - View time cards
   - Approve time cards

5. **Payroll (NEW)**
   - View payroll history
   - View pay stubs
   - Manage bank accounts

**Expected Duration:** 15-20 minutes

**Success Criteria:**
- All Detox tests pass
- No app crashes
- Offline functionality works

---

## Complete Test Execution Sequence

### Quick Test Run (Backend Only)
```bash
# 1. Start backend
cd backend && npm run dev

# 2. Run E2E script
cd backend && ts-node scripts/e2e-test.ts

# 3. Run integration tests
cd backend && npm run test:integration
```

### Full Test Suite (All Components)
```bash
# Step 1: Backend API E2E
cd backend
ts-node scripts/e2e-test.ts

# Step 2: Backend Integration Tests
npm run test:integration

# Step 3: Admin App E2E (in separate terminal)
cd ../admin-app
npx playwright test

# Step 4: Mobile App E2E (in separate terminal)
cd ../mobile
detox test --configuration ios.sim.debug
```

### CI/CD Test Execution
```bash
# All tests run automatically in CI/CD
# See .github/workflows/e2e-tests.yml
```

---

## Test Data Management

### Test Data Cleanup

**Backend:**
```bash
# Clean test data (if needed)
cd backend
ts-node scripts/cleanup-test-data.ts
```

**Admin App:**
- Tests create and clean up their own data
- Use unique test identifiers (timestamps, UUIDs)

**Mobile App:**
- Tests use isolated test data
- Cleanup happens automatically after each test

### Test Data Requirements

1. **API Key:** Valid test API key with admin permissions
2. **Database:** Clean test database (or isolated test schema)
3. **External Services:** Mocked or sandbox accounts
   - Stripe (test mode)
   - PayPal (sandbox)
   - QuickBooks (sandbox)
   - Plaid (sandbox)

---

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Check DATABASE_URL environment variable
   - Ensure PostgreSQL is running
   - Verify database exists

2. **API Key Authentication Failures**
   - Verify TEST_API_KEY is set
   - Check API key has required permissions
   - Ensure backend is running

3. **Playwright Browser Issues**
   - Run `npx playwright install` to install browsers
   - Check browser permissions
   - Try running in headed mode for debugging

4. **Detox Build Failures**
   - Clean build: `detox clean-framework-cache && detox build-framework-cache`
   - Check Xcode/Android Studio setup
   - Verify simulator/emulator is running

5. **Test Timeouts**
   - Increase timeout in test configuration
   - Check network connectivity
   - Verify services are running

### Debug Mode

**Backend:**
```bash
# Run with verbose logging
DEBUG=* ts-node scripts/e2e-test.ts
```

**Playwright:**
```bash
# Debug mode with inspector
npx playwright test --debug
```

**Detox:**
```bash
# Debug mode
detox test --configuration ios.sim.debug --loglevel verbose
```

---

## Test Coverage Goals

- **Backend API:** 100% of critical endpoints
- **Backend Integration:** 75%+ coverage
- **Admin App E2E:** All critical workflows
- **Mobile App E2E:** All critical workflows
- **Overall System:** 80%+ coverage

---

## Test Execution Schedule

### Pre-Commit (Local)
- Run backend integration tests
- Run affected E2E tests

### Pre-Push (Local)
- Run full backend test suite
- Run admin app E2E tests (if changed)

### CI/CD (Automated)
- Full test suite on every PR
- Full test suite on main branch push
- Nightly full test runs

---

## Next Steps

1. **Create Payroll E2E Tests**
   - Backend: `backend/src/__tests__/integration/payroll.test.ts`
   - Admin App: `admin-app/e2e/payroll-workflow.spec.js`
   - Mobile App: `mobile/e2e/payroll-workflow.e2e.js`

2. **Create Employee Bank Accounts E2E Tests**
   - Backend: `backend/src/__tests__/integration/employee-bank-accounts.test.ts`

3. **Update E2E Test Script**
   - Add payroll workflow to `backend/scripts/e2e-test.ts`

4. **CI/CD Integration**
   - Ensure all new tests run in CI/CD
   - Add test coverage reporting

---

## Summary

This plan provides a systematic approach to running all E2E tests:

1. **Backend API E2E** - Script-based tests for complete workflows
2. **Backend Integration** - Jest-based API integration tests
3. **Admin App E2E** - Playwright tests for UI workflows
4. **Mobile App E2E** - Detox tests for mobile workflows

Each phase can be run independently or as part of a complete test suite. The plan includes troubleshooting guides, test data management, and CI/CD integration strategies.

