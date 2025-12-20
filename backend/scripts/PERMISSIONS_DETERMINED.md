# Required Permissions - DETERMINED

## Critical Discovery

**Root Cause Found:** The remote server at `192.168.4.100:4000` is running **OLD CODE** that doesn't have most routes mounted.

### Evidence
- Local `index.ts`: **400+ lines** with all routes mounted
- Remote `index.ts`: **28 lines** with only basic routes (customers, jobs)
- Route files exist on remote server but are **not imported or mounted**

## Required Permissions Summary

### Routes That Work (Mounted on Remote Server)

**No Authentication Required:**
- ✅ `GET /api/customers` 
- ✅ `POST /api/customers`
- ✅ `GET /api/jobs`
- ✅ `POST /api/jobs`
- ✅ `POST /api/customers/:id/billing-profiles`

### Routes That Don't Work (Not Mounted on Remote Server)

**These routes exist in code but are NOT mounted on remote server:**

**No Auth Required (in code):**
- ❌ `GET /api/parts` - Not mounted
- ❌ `GET /api/parts/most-used` - Not mounted
- ❌ `GET /api/quotes` - Not mounted
- ❌ `GET /api/invoices` - Not mounted
- ❌ `GET /api/suppliers` - Not mounted
- ❌ `GET /api/scheduling/upcoming` - Not mounted
- ❌ `GET /api/payments/cash-flow` - Not mounted

**Auth Required (in code):**
- ❌ `GET /api/compliance` - Not mounted (requires `authenticateApiKey`)
- ❌ `GET /api/compliance/upcoming` - Not mounted (requires `authenticateApiKey`)

## Permissions by Route (When Routes Are Available)

### Public Routes (No Auth)
- Parts: GET routes - no auth
- Quotes: GET routes - no auth
- Invoices: GET routes - no auth
- Suppliers: GET routes - no auth
- Scheduling: GET routes - no auth
- Payments: GET routes - no auth

### Auth Required Routes
- Compliance: **ALL routes require `authenticateApiKey`**
  - Applied at router level

### Admin Required Routes
- Quote approval: `POST /api/quotes/:id/approve` - requires admin
- Invoice approval: `POST /api/invoices/:id/approve` - requires admin
- Parts import: `POST /api/parts/import/*` - requires auth

## Current API Key Status

**Key:** `tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349`

**Status:**
- ✅ Valid and working
- ✅ Authenticates successfully
- ✅ Works for mounted routes (customers, jobs)
- ❌ Cannot access unmounted routes (404, not auth failure)

**User Role:** Unknown - appears to be admin based on setup script

## Solution

### Immediate Fix Required

**The remote server needs to be updated with the latest code:**

1. **Update Code on Remote Server**
   ```bash
   ssh andrew@192.168.4.100
   cd Documents/fs-tech/service-department/backend
   git pull origin main  # or whatever branch has latest code
   ```

2. **Rebuild and Restart**
   ```bash
   docker exec service-department-backend npm run build
   docker restart service-department-backend
   ```

3. **Verify Routes Are Mounted**
   ```bash
   docker exec service-department-backend wc -l /app/src/index.ts
   # Should be 400+ lines, not 28
   ```

### Alternative: Update E2E Tests

If updating the server isn't possible immediately, update e2e tests to:
1. Check route availability before testing
2. Skip tests for unavailable routes
3. Document which routes work on which server version

## Test Results

**Current Status with API Key:**
- ✅ 12 tests passing (routes that exist on remote server)
- ❌ 17 tests failing (routes that don't exist on remote server - 404s)

**After Server Update:**
- Expected: 25+ tests passing
- Remaining failures: Only routes that actually require different permissions

## Conclusion

**Permissions are NOT the issue.** The remote server is running old code that doesn't have most routes mounted. Once the server is updated with the latest code, the routes will be available and permissions will work as designed.

**Action Required:** Update remote server code to latest version.

