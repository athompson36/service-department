# Fix 404 Endpoints in iOS App

## Problem
Most Xcode app pages are returning 404 errors because the iOS app is calling endpoints that don't exist or have incorrect paths.

## Endpoint Mismatches Found

### 1. ❌ `/schedules?date=...` - DOES NOT EXIST
**iOS App Calls:** `GET /api/v1/schedules?date=...`  
**Backend Has:** 
- `POST /api/v1/jobs/:id/schedule` (schedule a job)
- `GET /api/v1/scheduling/upcoming` (get upcoming scheduled jobs)

**Fix:** Change iOS to use `/scheduling/upcoming?date=...`

### 2. ❌ `/sync/status` and `/sync/perform` - DO NOT EXIST
**iOS App Calls:** 
- `GET /api/v1/sync/status`
- `POST /api/v1/sync/perform`

**Backend Has:** No sync router exists

**Fix:** Either create these endpoints or remove from iOS app

### 3. ❌ `/time-cards?startDate=...&endDate=...` - WRONG PATH
**iOS App Calls:** `GET /api/v1/time-cards?startDate=...&endDate=...`  
**Backend Has:** 
- `GET /api/v1/employees/:id/time-cards?startDate=...&endDate=...`
- `GET /api/v1/time-tracking/:userId/entries?startDate=...&endDate=...`

**Fix:** Change iOS to use `/time-tracking/:userId/entries` or `/employees/:id/time-cards`

### 4. ❌ `/reports/{type}` - WRONG FORMAT
**iOS App Calls:** `GET /api/v1/reports/{type}?startDate=...&endDate=...`  
**Backend Has:** Specific endpoints:
- `/api/v1/reports/revenue`
- `/api/v1/reports/expenses`
- `/api/v1/reports/profit-loss`
- `/api/v1/reports/jobs`
- `/api/v1/reports/materials`
- `/api/v1/reports/cash-flow`
- `/api/v1/reports/tax`
- `/api/v1/reports/customers`
- `/api/v1/reports/schedule`

**Fix:** Change iOS to call specific report endpoints or create a wrapper endpoint

### 5. ⚠️ `/emails?folder=...` - NEEDS VERIFICATION
**iOS App Calls:** `GET /api/v1/emails?folder=...`  
**Backend Has:** `GET /api/v1/emails` (need to check if it accepts folder parameter)

**Fix:** Verify if folder parameter is supported, if not, add it or change iOS

### 6. ❌ `/bookkeeping/entries` - DOES NOT EXIST
**iOS App Calls:** 
- `GET /api/v1/bookkeeping/entries?startDate=...&endDate=...`
- `POST /api/v1/bookkeeping/entries`

**Backend Has:**
- `GET /api/v1/bookkeeping/payroll-summary`
- `POST /api/v1/bookkeeping/categorize`
- `GET /api/v1/bookkeeping/trends`

**Fix:** Either create `/bookkeeping/entries` endpoint or change iOS to use existing endpoints

### 7. ✅ `/tax/summary` - EXISTS
**iOS App Calls:** `GET /api/v1/tax/summary?year=...&quarter=...`  
**Backend Has:** `GET /api/v1/tax/summary?startDate=...&endDate=...` (different parameters!)

**Fix:** Update iOS to use `startDate` and `endDate` instead of `year` and `quarter`, or update backend to accept both formats

## Required Fixes

### High Priority (404 Errors)
1. Fix `/schedules` → Use `/scheduling/upcoming`
2. Remove or create `/sync/status` and `/sync/perform`
3. Fix `/time-cards` → Use `/time-tracking/:userId/entries` or `/employees/:id/time-cards`
4. Fix `/reports/{type}` → Use specific report endpoints
5. Fix `/bookkeeping/entries` → Create endpoint or use existing ones

### Medium Priority (Parameter Mismatches)
6. Verify `/emails?folder=...` parameter support
7. Fix `/tax/summary` parameter format


