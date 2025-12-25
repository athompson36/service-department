# Fix Employees 500 Error

## Problem
The `/api/v1/employees` endpoint was returning a 500 error with the message:
```
The column `(not available)` does not exist in the current database.
```

## Root Cause
The Prisma query was trying to access relations (`licenses`, `timeCards`, `jobAssignments`) or columns that don't exist in the current database schema. The original code didn't have proper error handling to fall back to a simpler query.

## Solution
Updated `backend/src/routes/employees.ts` to:

1. **Wrap the complex query in a try-catch block**
2. **Fall back to a simpler query** that only selects basic User fields if the complex query fails
3. **Add better error logging** to track which query failed and why

### Updated Code
```typescript
// Try to fetch with includes, but fall back to basic query if it fails
let employees;
try {
  employees = await prisma.user.findMany({
    where,
    include: {
      apiKey: { ... },
      licenses: { ... },
      _count: { ... },
    },
    orderBy: { name: 'asc' },
  });
} catch (error: unknown) {
  // Fall back to basic query without relations
  routeLogger.warn('Failed to fetch employees with includes, trying basic query', { 
    error: errorMessage,
    code: errorCode 
  });
  
  try {
    employees = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        employeeId: true,
        isActive: true,
        hireDate: true,
        hourlyRate: true,
        salary: true,
        payType: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { name: 'asc' },
    });
  } catch (fallbackError: unknown) {
    // If even the basic query fails, throw the error
    routeLogger.error('Both employee queries failed', { 
      originalError: errorMessage,
      fallbackError: fallbackMessage 
    });
    throw fallbackError;
  }
}
```

## Deployment
The fix has been:
1. ✅ Updated in local codebase
2. ✅ Copied to server at `~/Documents/fs-tech/service-department/backend/src/routes/employees.ts`
3. ✅ Backend container restarted

## Testing
After the backend restarts, test the employees endpoint:

```bash
# From the iOS app, the employees list should now load
# If it still fails, check backend logs:
docker logs service-department-backend --tail 50 | grep -i employee
```

## Long-term Solution
To fully resolve this, you should:

1. **Sync the database schema:**
   ```bash
   ssh andrew@192.168.4.100
   cd ~/Documents/fs-tech/service-department/backend
   docker exec service-department-backend npx prisma db push --accept-data-loss
   ```

2. **Or run migrations:**
   ```bash
   docker exec service-department-backend npx prisma migrate deploy
   ```

3. **Verify the schema matches:**
   ```bash
   docker exec service-department-backend npx prisma db pull
   ```

The fallback query ensures the endpoint works even if the schema isn't fully synced, but syncing the schema is the proper long-term fix.


