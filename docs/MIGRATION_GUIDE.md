# Migration Guide - Critical Items Implementation

This guide helps migrate existing routes to use the new validation, logging, and error handling utilities.

## Quick Start

### 1. Update Imports

Replace:
```typescript
import { Router, Request, Response } from "express";
```

With:
```typescript
import { Router, Request, Response } from "express";
import { validateCustomer, validateId, sanitizeString } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, sendErrorResponse, NotFoundError, ValidationError } from "../utils/errors";

const routeLogger = logger.withContext('RouteName');
```

### 2. Replace Console Statements

**Before:**
```typescript
console.log("Fetching customers");
console.error("Error:", error);
```

**After:**
```typescript
routeLogger.debug("Fetching customers");
routeLogger.error("Error fetching customers", error);
```

### 3. Wrap Route Handlers

**Before:**
```typescript
router.get("/", async (req: Request, res: Response) => {
  try {
    // ... code
  } catch (error: any) {
    console.error("Error:", error);
    res.status(500).json({ error: { message: "Failed" } });
  }
});
```

**After:**
```typescript
router.get("/", asyncHandler(async (req: Request, res: Response) => {
  routeLogger.debug("Fetching customers");
  
  const customers = await prisma.customer.findMany();
  
  routeLogger.info(`Fetched ${customers.length} customers`);
  res.json({ data: customers });
}));
```

### 4. Add Input Validation

**Before:**
```typescript
router.post("/", async (req: Request, res: Response) => {
  if (!req.body.name) {
    return res.status(400).json({ error: { message: "Name required" } });
  }
  // ...
});
```

**After:**
```typescript
router.post("/", asyncHandler(async (req: Request, res: Response) => {
  // Validate input
  const validation = validateCustomer(req.body);
  if (!validation.isValid) {
    throw new ValidationError('Validation failed', validation.errors);
  }

  // Sanitize inputs
  const sanitizedData = {
    name: sanitizeString(req.body.name, 255),
    phone: req.body.phone ? sanitizeString(req.body.phone, 50) : null,
  };

  const customer = await prisma.customer.create({ data: sanitizedData });
  res.status(201).json({ data: customer });
}));
```

### 5. Use Standardized Errors

**Before:**
```typescript
if (!customer) {
  return res.status(404).json({ error: { message: "Not found" } });
}
```

**After:**
```typescript
if (!customer) {
  throw new NotFoundError('Customer', id);
}
```

## Complete Example

### Before:
```typescript
import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";

export const customersRouter = Router();

customersRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const customer = await prisma.customer.findUnique({ where: { id } });
    
    if (!customer) {
      return res.status(404).json({
        error: { code: "NOT_FOUND", message: "Customer not found" }
      });
    }
    
    res.json({ data: customer });
  } catch (error: any) {
    console.error("Error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed" }
    });
  }
});
```

### After:
```typescript
import { Router, Request, Response } from "express";
import prisma from "../lib/prisma";
import { validateId } from "../utils/validation";
import { logger } from "../utils/logger";
import { asyncHandler, NotFoundError, ValidationError } from "../utils/errors";

export const customersRouter = Router();
const routeLogger = logger.withContext('CustomersRoute');

customersRouter.get("/:id", asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  routeLogger.debug(`Fetching customer: ${id}`);

  // Validate ID format
  if (!validateId(id)) {
    throw new ValidationError('Invalid customer ID format');
  }

  const customer = await prisma.customer.findUnique({ where: { id } });

  if (!customer) {
    throw new NotFoundError('Customer', id);
  }

  routeLogger.info(`Fetched customer: ${id}`);
  res.json({ data: customer });
}));
```

## Benefits

1. **Consistent Error Responses** - All errors follow the same format
2. **Better Logging** - Structured, searchable logs
3. **Input Security** - Validation and sanitization prevent attacks
4. **Less Boilerplate** - asyncHandler eliminates try/catch blocks
5. **Type Safety** - Validation ensures data integrity

## Migration Checklist

For each route file:
- [ ] Add imports (validation, logger, errors)
- [ ] Create routeLogger with context
- [ ] Replace console.log/error with logger
- [ ] Wrap handlers with asyncHandler
- [ ] Add input validation
- [ ] Add input sanitization
- [ ] Replace error responses with error classes
- [ ] Add ID validation for :id params
- [ ] Test the route

## Next Routes to Migrate

Priority order:
1. ✅ Customers (DONE)
2. Jobs
3. Parts
4. Suppliers
5. Invoices
6. Quotes
7. ... (remaining routes)

