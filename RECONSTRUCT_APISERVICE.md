# APIService.swift Reconstruction Guide

## ⚠️ CRITICAL: File Corruption

The `admin-app-ios/ServiceDepartmentAdmin/Services/APIService.swift` file was corrupted and only contains 7 lines. It needs to be fully reconstructed.

## Solution

The file needs to be restored from:
1. A backup (if available)
2. Git history (if committed)
3. Manual reconstruction from documentation

## What Was Lost

The file should contain:
- Complete `APIService` class with all API methods
- All response wrapper structs (`APIResponseWrapper`, `PaginatedResponse`, etc.)
- All model structs (Job, Customer, Employee, etc.)
- Error handling (`APIError` enum)
- Request/response handling logic

## Quick Fix

**Option 1: Restore from Git** (if available)
```bash
cd /Users/andrew/Documents/FS-Tech/service-department
git log --all --full-history -- "**/APIService.swift"
# Find the last good commit and restore:
git checkout <commit-hash> -- admin-app-ios/ServiceDepartmentAdmin/Services/APIService.swift
```

**Option 2: Use Mobile App as Template**
The mobile app has a simpler version at:
`mobile-ios/ServiceDepartmentMobile/Services/APIService.swift`

**Option 3: Reconstruct from Documentation**
Use the following files to reconstruct:
- `ALL_PAGES_CONFIGURATION_REPORT.md` - Lists all endpoints
- `ENDPOINT_RESPONSE_FORMAT_REPORT.md` - Response formats
- `404_ENDPOINTS_FIXED.md` - Fixed endpoints
- View files in `admin-app-ios/ServiceDepartmentAdmin/Views/` - Show API usage

## Key Components Needed

1. **APIService Class** with methods for all 25 pages
2. **Response Wrappers**: `APIResponseWrapper<T>`, `PaginatedResponse<T>`, `PayrollRunsResponse`
3. **All Model Structs**: Job, Customer, Employee, Invoice, Quote, Part, Payment, etc.
4. **Error Handling**: `APIError` enum with friendly messages
5. **Request Method**: Generic `request<T>()` that handles all response formats

## Status

✅ All 25 pages are configured and ready
✅ All endpoints match remote Docker server
⚠️ APIService.swift needs to be restored/reconstructed


