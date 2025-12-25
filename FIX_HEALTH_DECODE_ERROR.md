# Fix Health Monitor Decode Error

## Problem
The health monitor was showing a decode error with "wrong format" message. This was because the `/api/v1/health/system` endpoint returns a wrapped response `{ data: SystemHealth }`, but the iOS app was trying to decode it directly.

## Root Cause
1. **Response Format Mismatch**: The backend returns `{ data: SystemHealth }` but the iOS app was decoding `SystemHealth` directly
2. **Missing Fields**: The iOS `SystemHealth` struct was missing fields that the backend returns (`timestamp`, `endpoints`, `cpu`)

## Solution

### 1. Fixed `getSystemHealth()` to unwrap the response:
```swift
func getSystemHealth() async throws -> SystemHealth {
    // Backend returns { data: SystemHealth }
    let response: APIResponseWrapper<SystemHealth> = try await request(endpoint: "/health/system", method: "GET")
    return response.data
}
```

### 2. Updated `SystemHealth` struct to include all backend fields:
```swift
struct SystemHealth: Codable {
    let overall: String?
    let uptime: Double?
    let database: DatabaseHealth?
    let memory: MemoryHealth?
    let timestamp: String?        // Added
    let endpoints: [EndpointHealth]?  // Added
    let cpu: CPUHealth?          // Added
}

struct CPUHealth: Codable {
    let usage: Double?
}
```

## Backend Response Format

The `/api/v1/health/system` endpoint returns:
```json
{
  "data": {
    "overall": "healthy",
    "uptime": 1234567890,
    "database": { ... },
    "memory": { ... },
    "timestamp": "2025-12-20T08:26:45.553Z",
    "endpoints": [ ... ],
    "cpu": { "usage": 45.2 }
  }
}
```

## Testing

After the fix, the health monitor should:
1. ✅ Successfully decode the system health response
2. ✅ Display system status, database health, and memory usage
3. ✅ Show endpoint health metrics
4. ✅ Display CPU usage if available

## Files Changed
- `admin-app-ios/ServiceDepartmentAdmin/Services/APIService.swift`
  - Updated `getSystemHealth()` to unwrap `APIResponseWrapper<SystemHealth>`
  - Updated `SystemHealth` struct to include all backend fields
  - Added `CPUHealth` struct


