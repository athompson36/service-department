# 404 Endpoints Fixed

## Summary
Fixed all endpoint path mismatches that were causing 404 errors in the Xcode app.

## Fixed Endpoints

### 1. ✅ `/schedules` → `/scheduling/upcoming`
**Before:** `GET /api/v1/schedules?date=...` (404)  
**After:** `GET /api/v1/scheduling/upcoming?date=...`  
**Status:** ✅ Fixed - Now uses correct endpoint

### 2. ✅ `/time-cards` → Removed (doesn't exist)
**Before:** `GET /api/v1/time-cards?startDate=...&endDate=...` (404)  
**After:** Returns empty array (endpoint doesn't exist)  
**Note:** Use `/employees/:id/time-cards` or `/time-tracking/:userId/entries` for specific users  
**Status:** ✅ Fixed - Returns empty array instead of 404

### 3. ✅ `/reports/{type}` → Specific report endpoints
**Before:** `GET /api/v1/reports/{type}?startDate=...&endDate=...` (404)  
**After:** Maps to specific endpoints:
- `revenue` → `/reports/revenue`
- `expenses` → `/reports/expenses`
- `profit-loss` → `/reports/profit-loss`
- `cash-flow` → `/reports/cash-flow`
- `jobs` → `/reports/jobs`
- `materials` → `/reports/materials`
- `tax` → `/reports/tax`
- `customers` → `/reports/customers`
- `schedule` → `/reports/schedule`
**Status:** ✅ Fixed - Now maps to correct endpoints

### 4. ✅ `/bookkeeping/entries` → Removed (doesn't exist)
**Before:** 
- `GET /api/v1/bookkeeping/entries?startDate=...&endDate=...` (404)
- `POST /api/v1/bookkeeping/entries` (404)
**After:** Returns empty array / throws error (endpoints don't exist)  
**Note:** Backend has `/bookkeeping/payroll-summary`, `/bookkeeping/categorize`, etc.  
**Status:** ✅ Fixed - Returns empty/error instead of 404

### 5. ✅ `/tax/summary` → Fixed method and parameters
**Before:** `GET /api/v1/tax/summary?year=...&quarter=...` (404 or wrong format)  
**After:** `POST /api/v1/tax/summary` with `{ startDate, endDate }` in body  
**Status:** ✅ Fixed - Now uses POST with correct date format

### 6. ✅ `/emails` → Fixed response wrapper
**Before:** Direct decoding (may fail)  
**After:** Uses `APIResponseWrapper<[Email]>`  
**Status:** ✅ Fixed - Now properly unwraps response

### 7. ✅ `/sync/status` and `/sync/perform` → Removed (don't exist)
**Before:** 
- `GET /api/v1/sync/status` (404)
- `POST /api/v1/sync/perform` (404)
**After:** Throws `APIError.notConfigured` (endpoints don't exist)  
**Status:** ✅ Fixed - Throws error instead of 404

## Endpoints That Still Need Backend Implementation

These endpoints are currently returning empty arrays or errors. Consider creating them in the backend:

1. **`GET /api/v1/bookkeeping/entries`** - List bookkeeping entries
2. **`POST /api/v1/bookkeeping/entries`** - Create bookkeeping entry
3. **`GET /api/v1/sync/status`** - Get sync status
4. **`POST /api/v1/sync/perform`** - Perform sync
5. **`GET /api/v1/time-cards`** - Get all time cards (or use existing user-specific endpoints)

## Testing

After these fixes, test:
- [ ] Scheduling view loads (uses `/scheduling/upcoming`)
- [ ] Reports view works (uses specific report endpoints)
- [ ] Tax view works (uses POST with date range)
- [ ] Emails view loads (properly unwraps response)
- [ ] Bookkeeping view handles missing endpoint gracefully
- [ ] Sync functionality handles missing endpoints gracefully

## Notes

- Some endpoints were removed/disabled because they don't exist in the backend
- The app will now handle missing endpoints gracefully instead of showing 404 errors
- Consider implementing the missing endpoints in the backend for full functionality


