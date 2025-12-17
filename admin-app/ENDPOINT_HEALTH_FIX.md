# Endpoint Health Status Fix

**Date**: 2025-01-16  
**Issue**: API endpoints showing as "degraded" incorrectly

## Problem

Endpoints were being marked as "degraded" too aggressively due to strict thresholds:
- Success rate < 95% → degraded
- Response time > 1000ms → degraded

This caused endpoints to show as degraded even when they were functioning normally.

**Example**: `/api/v1/health/system` with 2 requests, 1126ms response time, 0% error rate was showing as degraded.

## Solution

Updated thresholds in `backend/src/services/healthMonitoringService.ts` to be more lenient and statistically sound:

### New Thresholds

**Degraded Status:**
- Success rate < 80% (was 95%) - allows for occasional 5xx errors
- Response time > 2000ms (was 1000ms) - more reasonable for complex operations
- Only applies if endpoint has ≥ 3 requests (statistical significance)

**Down Status:**
- Success rate < 50% (was 70%) - only mark down if truly failing
- Response time > 10000ms (was 5000ms) - only mark down if extremely slow
- Only applies if endpoint has ≥ 10 requests (statistical significance)

**Healthy Status:**
- Endpoints with < 3 requests are always considered healthy (insufficient data)
- Default status is healthy unless thresholds are met

## Changes Made

**File**: `backend/src/services/healthMonitoringService.ts`

```typescript
// Before:
if (successRate < 95 || avgResponseTime > 1000) {
  status = 'degraded';
}

// After:
if (metrics.requests >= 3) {
  if (successRate < 80 || avgResponseTime > 2000) {
    status = 'degraded';
  }
  if (metrics.requests >= 10 && (successRate < 50 || avgResponseTime > 10000)) {
    status = 'down';
  }
}
// Endpoints with < 3 requests are always healthy
```

## Impact

- Endpoints will now only show as degraded if they have:
  - Significant failure rate (< 80% success) OR
  - Consistently slow response times (> 2 seconds)
  - AND enough requests to be statistically significant (≥ 3)

- Endpoints with few requests won't be marked as degraded due to insufficient data

- More accurate health reporting that reflects actual endpoint performance

## Deployment Steps

**IMPORTANT**: After deploying the code changes, you need to:

1. **Restart the backend service** for the changes to take effect
2. **Reset health metrics** to clear old cached data:
   ```bash
   curl -X POST http://192.168.4.100:4000/api/v1/health/reset-metrics \
     -H "Authorization: Bearer YOUR_API_KEY"
   ```
   Or use the System Utilities page to reset metrics

3. **Wait for new requests** - endpoints will be re-evaluated as new requests come in

## Why Reset Metrics?

The old metrics were calculated with the old thresholds. Even after restarting, endpoints with old metrics might still show the old status until:
- The metrics expire (after MAX_METRICS_AGE = 10 minutes), OR
- You reset the metrics manually

## Testing

After deploying and resetting metrics, endpoints should:
1. Show as "healthy" if they have < 3 requests
2. Show as "healthy" if success rate ≥ 80% and response time ≤ 2000ms
3. Show as "degraded" only when there are real performance issues
4. Show as "down" only when there are severe issues (≥ 10 requests, < 50% success, or > 10s response time)

## Example

**Before Fix:**
- `/api/v1/health/system`: 2 requests, 1126ms, 0% errors → **DEGRADED** ❌

**After Fix:**
- `/api/v1/health/system`: 2 requests, 1126ms, 0% errors → **HEALTHY** ✅
- (Because it has < 3 requests, insufficient data = healthy by default)
