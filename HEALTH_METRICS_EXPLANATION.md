# Why Endpoints Are Showing as DOWN

## The Problem

Your health monitor is showing several endpoints as DOWN because:

1. **Old Metrics Still in Memory**: The metrics were collected BEFORE we fixed the health monitoring logic. Old metrics still have 4xx errors (like 401/403 auth failures) counted as failures, even though we now count them as successes.

2. **Success Rate Thresholds**: Endpoints are marked as DOWN if:
   - Success rate < 70% (after at least 5 requests)
   - OR response time > 5000ms

3. **Current Status**:
   - `/api/v1/health/system` - 65.6% success (below 70% threshold) ❌
   - `/api/v1/health/endpoints` - 61.8% success (below 70% threshold) ❌
   - `/api/v1/compliance-scanner/missing-requirements` - 0% success (actual failures) ❌
   - `/api/v1/compliance-scanner/status` - 0% success (actual failures) ❌

## The Solution

### Option 1: Reset Metrics (Recommended)
I've added a new endpoint to reset all metrics:

```bash
POST /api/health/reset-metrics
Authorization: Bearer YOUR_API_KEY
```

This will clear all old metrics and start fresh. New requests will be counted correctly (4xx = success, only 5xx = failure).

### Option 2: Wait for Metrics to Age Out
Old metrics will automatically be removed after 24 hours. But this means you'll see incorrect status for a while.

### Option 3: Restart Backend
Restarting the backend will clear all in-memory metrics, but this is more disruptive.

## Why Compliance Scanner Shows 0% Success

The compliance scanner endpoints showing 0% success suggests they're actually failing. This could be:

1. **Missing API Key**: The compliance scanner AI agent might not have an API key configured
2. **Authentication Issues**: The endpoints require admin access
3. **Actual Server Errors**: There might be 5xx errors happening

Check the backend logs to see what errors are occurring.

## How to Fix

1. **Reset Metrics** (via admin app or API call):
   ```javascript
   // In admin app, you can add a button to call:
   await apiClient.post('/health/reset-metrics');
   ```

2. **Check Compliance Scanner**:
   - Verify API key is configured: `OPENAI_API_KEY_COMPLIANCE_SCANNER`
   - Check backend logs for errors
   - Test the endpoint directly

3. **Monitor After Reset**:
   - After resetting, new requests will be counted correctly
   - Endpoints should show accurate status within a few minutes

## Expected Behavior After Reset

- Health endpoints should show **HEALTHY** (4xx auth errors won't count as failures)
- Compliance scanner will show actual status (if it's failing, it will still show DOWN, but for the right reasons)
- System status should improve

## Next Steps

1. Reset metrics using the new endpoint
2. Check compliance scanner API key configuration
3. Monitor for a few minutes to see updated status
4. If compliance scanner still fails, check backend logs for actual errors






