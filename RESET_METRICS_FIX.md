# Reset Metrics 404 Fix

## Issue

The `/api/health/reset-metrics` endpoint returns 404 because:
- The route was added to the code but the server hasn't been restarted
- The new route needs to be registered when the server starts

## Solution

**Restart the backend server** to register the new route:

```bash
# On the server (SSH)
cd /path/to/the-service-department-app
docker-compose restart backend

# Wait 15-20 seconds for startup
sleep 20

# Verify the route is available
curl -X POST http://192.168.4.100:4000/api/health/reset-metrics \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json"
```

## Route Details

- **Path**: `/api/health/reset-metrics` or `/api/v1/health/reset-metrics`
- **Method**: POST
- **Auth**: Required (API Key + Admin role)
- **Response**: `{ data: { message: string, timestamp: string } }`

## After Restart

1. **Test the endpoint:**
   ```bash
   curl -X POST http://192.168.4.100:4000/api/v1/health/reset-metrics \
     -H "Authorization: Bearer YOUR_API_KEY"
   ```

2. **In Admin App:**
   - Go to Health Monitor page
   - Click "Reset Metrics" button
   - Should work without 404 error

3. **Verify:**
   - Should see success message
   - Metrics will be cleared
   - New requests will start fresh metrics

## Alternative: Manual Reset via API

If you can't restart immediately, you can manually clear metrics by restarting the container (which clears in-memory data):

```bash
docker-compose restart backend
```

This will clear all metrics since they're stored in memory.






