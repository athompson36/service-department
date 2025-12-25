# Dashboard 500 Error Debugging

## Issue
The dashboard is showing a 500 error when loading.

## Possible Causes

1. **Endpoint Path Issue**: The base URL is `http://192.168.4.100:4000/api/v1`, so endpoints should be:
   - `/health` → `http://192.168.4.100:4000/api/v1/health` ✅
   - `/jobs` → `http://192.168.4.100:4000/api/v1/jobs` ✅

2. **Authentication Issue**: The API key might not be set correctly or the header format is wrong.

3. **Response Format**: The API might be returning an error response that we're not handling correctly.

## Debugging Steps

1. **Check Console Logs**: When the app runs, check the Xcode console for:
   - "API Error Response" messages
   - "Failed to decode response" messages
   - The actual error response from the server

2. **Verify API Key**: Make sure the API key is correctly set in AuthenticationManager

3. **Test Endpoints Manually**: Use curl or Postman to test:
   ```bash
   curl -H "x-api-key: YOUR_API_KEY" http://192.168.4.100:4000/api/v1/health
   curl -H "x-api-key: YOUR_API_KEY" http://192.168.4.100:4000/api/v1/jobs
   ```

4. **Check Backend Logs**: Look at the backend server logs to see what error is being returned

## Recent Fixes Applied

1. ✅ Added better error logging in APIService
2. ✅ Made dashboard load each endpoint independently (one failure doesn't break all)
3. ✅ Fixed HealthResponse to handle optional fields
4. ✅ Added response logging for 400+ status codes

## Next Steps

If the error persists:
1. Check the Xcode console for the actual error message
2. Verify the API key is valid
3. Check backend server logs
4. Test endpoints manually with curl

