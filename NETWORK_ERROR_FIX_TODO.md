# Network Connection Error Fix - TODO List

## Problem
The app is experiencing `NSURLErrorDomain Code=-1009 "The Internet connection appears to be offline"` errors with `_NSURLErrorNWPathKey=unsatisfied (Local network prohibited)`. This indicates:

1. **Local Network Permission**: macOS requires explicit permission to access local network
2. **App Transport Security**: HTTP connections to local IPs need ATS exceptions
3. **Excessive Retries**: Multiple views are making simultaneous requests, causing connection spam
4. **Poor Error Handling**: Errors are being logged excessively to console

## Solutions Implemented

### ✅ 1. Info.plist Configuration
- Added `NSLocalNetworkUsageDescription` to request local network permission
- Added `NSAppTransportSecurity` with:
  - `NSAllowsLocalNetworking = true`
  - Exception domains for `192.168.4.100` and `localhost` with `NSExceptionAllowsInsecureHTTPLoads = true`

### 🔄 2. Retry Logic (In Progress)
- Add exponential backoff retry mechanism to `APIService.request()`
- Limit retries to 3 attempts with delays: 1s, 2s, 4s
- Only retry on network errors (-1009, -1001, etc.), not on 4xx/5xx errors

### 🔄 3. Request Throttling (Pending)
- Add request deduplication/caching to prevent multiple simultaneous requests to same endpoint
- Use a simple in-memory cache with TTL (e.g., 5 seconds)
- Track pending requests to avoid duplicates

### 🔄 4. Error Handling Improvements (Pending)
- Reduce console logging for network errors
- Show user-friendly error messages in UI instead of console spam
- Add network status indicator
- Implement graceful degradation when offline

### 🔄 5. Network Reachability (Pending)
- Add network reachability checking before making API calls
- Use `Network` framework to check connectivity
- Show offline indicator when network is unavailable

## Implementation Steps

1. ✅ Update Info.plist with network permissions
2. 🔄 Add retry logic to APIService
3. ⏳ Add request caching/throttling
4. ⏳ Improve error handling and reduce logging
5. ⏳ Add network reachability checking
6. ⏳ Test with actual network connection

## Testing Checklist

- [ ] App requests local network permission on first launch
- [ ] HTTP connections to 192.168.4.100 work without errors
- [ ] Failed requests retry with exponential backoff
- [ ] No duplicate requests to same endpoint
- [ ] Error messages are user-friendly, not console spam
- [ ] Network status is clearly indicated to user
- [ ] App handles offline state gracefully


