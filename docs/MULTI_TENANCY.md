# Multi-Tenancy Support

## Overview

The Service Department Management System includes a foundation for multi-tenancy support. This allows the system to serve multiple organizations (tenants) with complete data isolation.

## Architecture

### Tenant Detection

The system supports multiple methods for tenant detection:

1. **Subdomain** (e.g., `tenant1.example.com`)
2. **Domain** (e.g., `tenant1.com`)
3. **Header** (`X-Tenant-ID`)
4. **Query Parameter** (`?tenant_id=...`)
5. **Path Parameter** (`/:tenantId/...`)
6. **User's Tenant** (from authenticated user)

### Tenant Isolation

All data is isolated by `tenant_id`. Each tenant has:
- Complete data isolation
- Tenant-specific configuration
- Feature flags
- Usage limits
- Billing information

## Database Schema Requirements

**Note:** Full implementation requires database schema changes. Add `tenant_id` to all relevant tables:

```prisma
model Tenant {
  id            String   @id @default(cuid())
  name          String
  subdomain     String?  @unique
  domain        String?  @unique
  status        String   @default("trial") // active, suspended, trial, cancelled
  plan          String   @default("standard")
  billingEmail  String?
  configuration Json     @default("{}")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  users         User[]
  jobs          Job[]
  customers     Customer[]
  // ... other relations
}

model TenantBilling {
  id              String   @id @default(cuid())
  tenantId        String   @unique
  tenant          Tenant   @relation(fields: [tenantId], references: [id])
  plan            String
  billingCycle    String   // monthly, yearly
  amount          Float
  currency        String   @default("USD")
  nextBillingDate DateTime
  status          String   @default("active") // active, past_due, cancelled
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

// Add tenantId to all models:
model Job {
  // ... existing fields
  tenantId String
  tenant   Tenant @relation(fields: [tenantId], references: [id])
  // ... rest of relations
}

model Customer {
  // ... existing fields
  tenantId String
  tenant   Tenant @relation(fields: [tenantId], references: [id])
  // ... rest of relations
}

// Repeat for all models that need tenant isolation
```

## Usage

### Middleware

Apply multi-tenancy middleware to routes that need tenant isolation:

```typescript
import { multiTenancyMiddleware } from '../middleware/multiTenancy';

router.use(multiTenancyMiddleware);
```

The middleware will:
- Detect tenant from request
- Validate tenant exists and is active
- Add tenant to request context (`req.tenant`, `req.tenantId`)
- Add tenant headers to response

### Query Isolation

Use tenant isolation helpers in Prisma queries:

```typescript
import { getTenantWhere } from '../middleware/multiTenancy';

// In a service
const jobs = await prisma.job.findMany({
  where: getTenantWhere(tenantId, {
    status: 'scheduled',
  }),
});
```

### Feature Flags

Check if tenant has access to a feature:

```typescript
import { requireFeature } from '../middleware/multiTenancy';

router.get('/advanced-feature', requireFeature('advanced_analytics'), handler);
```

### Usage Limits

Check tenant limits:

```typescript
import { checkTenantLimit } from '../middleware/multiTenancy';

router.post('/jobs', checkTenantLimit('maxJobs'), handler);
```

## API Endpoints

### Tenant Management

- `GET /api/tenants` - List all tenants (admin only)
- `GET /api/tenants/:id` - Get tenant
- `POST /api/tenants` - Create tenant (admin only)
- `PATCH /api/tenants/:id` - Update tenant (admin only)

### Tenant Configuration

- `GET /api/tenants/:id/configuration` - Get configuration
- `PATCH /api/tenants/:id/configuration` - Update configuration (admin only)

### Tenant Billing

- `GET /api/tenants/:id/billing` - Get billing information
- `PATCH /api/tenants/:id/billing` - Update billing (admin only)

### Tenant Usage

- `GET /api/tenants/:id/usage` - Get usage statistics

### Feature & Limit Checks

- `GET /api/tenants/:id/features/:feature` - Check if feature enabled
- `GET /api/tenants/:id/limits/:limitType` - Check limit status

## Configuration

### Environment Variables

```env
# Enable multi-tenancy mode
MULTI_TENANT_ENABLED=true

# Default tenant (for single-tenant mode)
DEFAULT_TENANT_ID=default
```

### Tenant Configuration Structure

```typescript
{
  features: {
    advanced_analytics: true,
    custom_branding: false,
    api_access: true,
  },
  limits: {
    maxUsers: 50,
    maxJobs: 1000,
    maxStorageGB: 100,
    maxApiCalls: 10000,
  },
  settings: {
    timezone: 'America/New_York',
    currency: 'USD',
    dateFormat: 'MM/DD/YYYY',
  },
}
```

## Migration Strategy

### Phase 1: Single Tenant (Current)
- All data belongs to default tenant
- No tenant_id in database
- Middleware disabled

### Phase 2: Multi-Tenant Foundation (Current Implementation)
- Service and middleware created
- Database schema changes required
- Can be tested with placeholder data

### Phase 3: Full Multi-Tenancy
1. Add Tenant and TenantBilling models
2. Add tenant_id to all relevant tables
3. Migrate existing data to default tenant
4. Enable multi-tenancy middleware
5. Update all queries to include tenant_id
6. Test tenant isolation

### Phase 4: Advanced Features
- Tenant-specific branding
- Custom domains per tenant
- Tenant-to-tenant data sharing (if needed)
- Tenant analytics and reporting

## Best Practices

### 1. Always Filter by Tenant

```typescript
// Good
const jobs = await prisma.job.findMany({
  where: { tenantId, status: 'scheduled' },
});

// Bad - no tenant filter
const jobs = await prisma.job.findMany({
  where: { status: 'scheduled' },
});
```

### 2. Validate Tenant Access

```typescript
// Always validate resource belongs to tenant
const job = await prisma.job.findUnique({
  where: { id: jobId, tenantId },
});

if (!job) {
  throw new Error('Job not found or access denied');
}
```

### 3. Use Middleware

Apply multi-tenancy middleware early in the request pipeline:

```typescript
app.use('/api', multiTenancyMiddleware);
```

### 4. Check Limits Before Operations

```typescript
const limitCheck = await checkLimit(tenantId, 'maxJobs', currentJobCount);
if (!limitCheck.withinLimit) {
  throw new Error('Job limit exceeded');
}
```

## Security Considerations

1. **Data Isolation**: Ensure all queries filter by tenant_id
2. **Access Control**: Validate tenant access for all resources
3. **Subdomain Validation**: Validate subdomain ownership
4. **Billing Enforcement**: Check billing status before operations
5. **Rate Limiting**: Apply per-tenant rate limits

## Testing

### Single Tenant Mode

```typescript
// Disable multi-tenancy
process.env.MULTI_TENANT_ENABLED = 'false';
```

### Multi-Tenant Mode

```typescript
// Enable multi-tenancy
process.env.MULTI_TENANT_ENABLED = 'true';

// Set tenant in request
req.headers['x-tenant-id'] = 'test-tenant-id';
```

## Support

For questions about multi-tenancy:

1. Review this documentation
2. Check the service implementation (`multiTenancyService.ts`)
3. Review middleware implementation (`multiTenancy.ts`)
4. Test with placeholder data before schema changes

## Future Enhancements

- Tenant-to-tenant data sharing
- Tenant analytics dashboard
- Automated tenant provisioning
- Tenant-specific customizations
- White-label support

