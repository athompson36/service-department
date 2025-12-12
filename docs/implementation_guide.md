# Implementation Guide – Quick Start

This guide provides detailed implementation steps for getting started with PROPER Management development.

## Immediate Next Steps (Phase 1)

### 1. Database Setup

#### Install Prisma
```bash
cd backend
npm install prisma @prisma/client
npm install -D prisma
```

#### Initialize Prisma
```bash
npx prisma init
```

This creates:
- `prisma/schema.prisma` - Database schema definition
- `.env` - Environment variables (add your DATABASE_URL)

#### Database Connection
Add to `.env`:
```
DATABASE_URL="postgresql://user:password@localhost:5432/service_department?schema=public"
```

### 2. Schema Implementation

Start with the core entities in this order:

1. **Customer & BillingProfile** (foundation for all jobs)
2. **Job** (depends on Customer)
3. **Part & Supplier** (foundation for materials)
4. **JobMaterial** (depends on Job and Part)
5. **Financial entities** (Invoice, PurchaseOrder, SupplierInvoice)
6. **ComplianceItem** (standalone)

#### Example: Customer Schema
```prisma
model Customer {
  id            String   @id @default(cuid())
  name          String
  phone         String?
  primaryEmail  String?  @map("primary_email")
  notes         String?
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  billingProfiles BillingProfile[]
  jobs            Job[]

  @@map("customers")
}

model BillingProfile {
  id                  String   @id @default(cuid())
  customerId          String   @map("customer_id")
  label               String?  // "Main Office", "Accounting", etc.
  billingName         String   @map("billing_name")
  billingAddressLine1 String  @map("billing_address_line1")
  billingAddressLine2 String?  @map("billing_address_line2")
  city                String
  state               String
  postalCode          String   @map("postal_code")
  country             String   @default("USA")
  billingEmail        String?  @map("billing_email")
  billingPhone        String?  @map("billing_phone")
  businessCardImageUrl String? @map("business_card_image_url")
  ocrJson             Json?    @map("ocr_json")
  isDefault           Boolean  @default(false) @map("is_default")
  createdAt           DateTime @default(now()) @map("created_at")
  updatedAt           DateTime @updatedAt @map("updated_at")

  customer Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)
  jobs     Job[]

  @@map("billing_profiles")
}
```

### 3. Generate Migrations

```bash
npx prisma migrate dev --name init
```

This creates the database tables and generates the Prisma Client.

### 4. Material Database Import (Phase 3, but prepare schema now)

**Important**: The real business data in `service-dep-docs/material_list_database.pdf` needs to be imported. 

When implementing Phase 3, you'll need to:

1. **Install PDF parsing library**:
```bash
npm install pdf-parse
npm install -D @types/pdf-parse
```

2. **Create import script structure**:
```
backend/scripts/
  /import/
    material-import.ts
  /utils/
    pdf-parser.ts
    data-validator.ts
```

3. **Ensure Part schema includes import fields**:
   - `part_number` (original part number from PDF)
   - `import_source` (track where data came from)
   - `imported_at` (timestamp)
   - `metadata_json` (preserve original data)

See `docs/data_integration_guide.md` for detailed import process.

### 5. Set Up Prisma Client

Create `backend/src/lib/prisma.ts`:
```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default prisma;
```

### 6. Replace In-Memory Stores

Update `backend/src/routes/customers.ts`:
- Import Prisma client
- Replace `customers` array with database queries
- Add proper error handling
- Add validation

### 7. Add Environment Configuration

Create `backend/src/config/env.ts`:
```typescript
export const config = {
  port: process.env.PORT || 4000,
  databaseUrl: process.env.DATABASE_URL!,
  nodeEnv: process.env.NODE_ENV || 'development',
};
```

## API Design Patterns

### Standard Response Format
```typescript
// Success
{
  data: T,
  meta?: {
    page?: number,
    limit?: number,
    total?: number
  }
}

// Error
{
  error: {
    code: string,
    message: string,
    details?: any
  }
}
```

### Route Structure
```
/api/v1/
  /customers
    GET    /              - List customers
    POST   /              - Create customer
    GET    /:id           - Get customer
    PUT    /:id           - Update customer
    DELETE /:id           - Delete customer
    GET    /:id/billing-profiles - List billing profiles
    POST   /:id/billing-profiles - Create billing profile

  /jobs
    GET    /              - List jobs
    POST   /              - Create job
    GET    /:id           - Get job
    PUT    /:id           - Update job
    POST   /:id/materials - Add materials to job
    GET    /:id/materials - Get job materials

  /intake
    POST   /job           - Customer intake form submission
```

### Error Handling Middleware

Create `backend/src/middleware/errorHandler.ts`:
```typescript
import { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error(err);
  
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: err.message,
    },
  });
}
```

### Validation Middleware

Use a library like `zod` for request validation:
```bash
npm install zod
```

Example:
```typescript
import { z } from 'zod';

const createCustomerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional(),
  primaryEmail: z.string().email().optional(),
  notes: z.string().optional(),
});

export function validateCreateCustomer(req, res, next) {
  try {
    req.body = createCustomerSchema.parse(req.body);
    next();
  } catch (error) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: error.message } });
  }
}
```

## Testing Strategy

### Unit Tests
- Test business logic functions
- Test data transformation
- Mock database calls

### Integration Tests
- Test API endpoints end-to-end
- Use test database
- Clean up after tests

### Test Setup
```bash
npm install -D jest @types/jest ts-jest supertest @types/supertest
```

## Code Organization

```
backend/src/
  /config/        - Configuration files
  /lib/           - Shared utilities (Prisma client, etc.)
  /middleware/    - Express middleware
  /routes/         - Route handlers
  /services/       - Business logic
  /types/          - TypeScript types
  /utils/          - Helper functions
  /validators/     - Request validation schemas
```

## Development Workflow

1. **Create/Update Schema** → `prisma/schema.prisma`
2. **Generate Migration** → `npx prisma migrate dev --name description`
3. **Update Prisma Client** → Auto-generated after migration
4. **Implement Service Layer** → Business logic in `services/`
5. **Create Route Handler** → Wire up in `routes/`
6. **Add Validation** → Request validation in `validators/`
7. **Test** → Write tests for new functionality
8. **Document** → Update API docs

## Key Implementation Notes

### Job Numbering
Implement in a service:
```typescript
// services/jobService.ts
export async function generateJobNumber(): Promise<string> {
  const year = new Date().getFullYear().toString().slice(-2);
  const lastJob = await prisma.job.findFirst({
    where: { jobNumber: { startsWith: year } },
    orderBy: { createdAt: 'desc' },
  });
  
  let sequence = 1;
  if (lastJob) {
    const lastSeq = parseInt(lastJob.jobNumber.split('-')[1]);
    sequence = lastSeq + 1;
  }
  
  return `${year}-${sequence.toString().padStart(3, '0')}`;
}
```

### Materials Source Tracking
When adding materials to a job, track source:
```typescript
{
  partId: string,
  quantity: number,
  sourceType: 'truck_stock' | 'po' | 'mixed',
  sourceDetails: {
    truckStockQty?: number,
    poId?: string,
    poQty?: number,
  }
}
```

### Status Workflows
Define status transitions:
```typescript
const JOB_STATUS_TRANSITIONS = {
  lead: ['estimating', 'cancelled'],
  estimating: ['scheduled', 'cancelled'],
  scheduled: ['working', 'cancelled'],
  working: ['complete'],
  complete: ['invoiced'],
  invoiced: ['paid'],
  paid: [], // terminal
  cancelled: [], // terminal
};
```

## Environment Variables

Create `.env.example`:
```
DATABASE_URL="postgresql://user:password@localhost:5432/service_department"
PORT=4000
NODE_ENV=development

# Future integrations
OPENAI_API_KEY=
PLAID_CLIENT_ID=
PLAID_SECRET=
QUICKBOOKS_CLIENT_ID=
QUICKBOOKS_CLIENT_SECRET=
SENDGRID_API_KEY=
GOOGLE_CALENDAR_CLIENT_ID=
GOOGLE_CALENDAR_CLIENT_SECRET=
```

## Next Phase Preparation

After completing Phase 1:
1. Review Phase 2 requirements
2. Set up intake form endpoint structure
3. Plan SMS integration (Twilio or similar)
4. Design intake form UI requirements (for future mobile app)

