# E2E Test Permissions Analysis

## Summary

After analyzing the codebase and testing the remote server, here are the findings:

## Authentication Requirements

### Routes That DON'T Require Authentication (Public/Optional)
- ✅ **Customers** - `/api/customers` - Works without auth
- ✅ **Jobs** - `/api/jobs` - Works without auth  
- ✅ **Billing Profiles** - `/api/customers/:id/billing-profiles` - Works without auth
- ❌ **Parts** - `/api/parts` - Returns 404 (route may not exist on remote server)
- ❌ **Quotes** - `/api/quotes` - Returns 404 (route may not exist on remote server)
- ❌ **Invoices** - `/api/invoices` - Returns 404 (route may not exist on remote server)
- ❌ **Suppliers** - `/api/suppliers` - Returns 404 (route may not exist on remote server)
- ❌ **Scheduling** - `/api/scheduling/upcoming` - Returns 404 (route may not exist on remote server)
- ❌ **Payments** - `/api/payments/cash-flow` - Returns 404 (route may not exist on remote server)

### Routes That REQUIRE Authentication
- ❌ **Compliance** - `/api/compliance` - Requires `authenticateApiKey` (ALL routes)
  - Even with valid API key, returns 404 (route may not exist on remote server)

### Routes That Require Admin Role
- **Quote Approval** - `/api/quotes/:id/approve` - Requires `authenticateApiKey` + `requireAdmin`
- **Invoice Approval** - `/api/invoices/:id/approve` - Requires `authenticateApiKey` + `requireAdmin`
- **Parts Import** - `/api/parts/import/*` - Requires `authenticateApiKey`

## Key Findings

### 1. API Versioning Issue
- **Problem**: All `/api/v1/*` routes return 404 on remote server
- **Working**: `/api/*` routes work (backward compatibility)
- **Conclusion**: Remote server may not have v1 router properly mounted, or is running older code

### 2. Missing Routes on Remote Server
Many routes that exist in the codebase return 404 on the remote server:
- `/api/parts` - 404
- `/api/quotes` - 404
- `/api/invoices` - 404
- `/api/suppliers` - 404
- `/api/compliance` - 404
- `/api/scheduling/upcoming` - 404
- `/api/payments/cash-flow` - 404

**Possible Reasons:**
1. Remote server is running older code that doesn't have these routes
2. Routes are mounted differently on remote server
3. Routes require different authentication/permissions
4. Routes are disabled or not deployed

### 3. Current API Key Permissions
The API key `tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349`:
- ✅ Works for customers, jobs, billing profiles
- ❌ Cannot access parts, quotes, invoices, compliance, suppliers, scheduling, payments (404s)

**User Role Check Needed:**
- The API key is linked to a user
- Need to verify if user has `admin` or `staff` role
- Admin role required for some operations (quote/invoice approval)

## Recommendations

### 1. Verify Remote Server Code Version
```bash
ssh andrew@192.168.4.100
docker exec service-department-backend cat /app/package.json | grep version
docker exec service-department-backend ls -la /app/src/routes/ | grep -E "(parts|quotes|invoices)"
```

### 2. Check User Role for API Key
```bash
# Query database to check user role
docker exec service-department-db psql -U <user> -d service_department -c \
  "SELECT u.email, u.name, u.role, ak.name as api_key_name, ak.is_active \
   FROM users u \
   JOIN api_keys ak ON u.api_key_id = ak.id \
   WHERE ak.key LIKE '%b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349%' \
   OR u.email = 'rod@servicedepartment.com';"
```

### 3. Update Remote Server Code
If routes are missing, the remote server may need:
- Code update/deployment
- Route registration fix
- Database migration

### 4. Test Route Availability
Create a script to test all routes:
```bash
# Test script to check which routes are available
for route in parts quotes invoices suppliers compliance scheduling payments; do
  echo "Testing /api/$route..."
  curl -s -H "Authorization: Bearer $TEST_API_KEY" \
    http://192.168.4.100:4000/api/$route | head -1
done
```

## Current Test Status

**With API Key Authentication:**
- ✅ 12 tests passing
- ❌ 17 tests failing (mostly 404s - routes don't exist on remote server)

**Authentication Status:**
- ✅ API key is valid and working
- ✅ Authentication headers are being sent correctly
- ❌ Many routes return 404 (not authentication issue, but route availability)

## Next Steps

1. **Verify remote server has latest code** - Check if routes exist in deployed code
2. **Check user role** - Ensure API key user has appropriate role (admin/staff)
3. **Update e2e tests** - Skip tests for routes that don't exist on remote server
4. **Document route availability** - Create a matrix of which routes work on which server

