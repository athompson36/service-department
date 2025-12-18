# Database Schema Documentation

## Overview

The Service Department uses PostgreSQL as its database, managed through Prisma ORM. This document describes the database schema, relationships, and key tables.

## Core Entities

### Customer

Stores customer information.

**Fields:**
- `id` (String, Primary Key) - Unique customer identifier
- `name` (String, Required) - Customer name
- `phone` (String, Optional) - Phone number
- `primaryEmail` (String, Optional) - Primary email address
- `notes` (String, Optional) - Additional notes
- `createdAt` (DateTime) - Creation timestamp
- `updatedAt` (DateTime) - Last update timestamp

**Relationships:**
- Has many `BillingProfile`
- Has many `Job`

### BillingProfile

Stores billing information for customers (supports multiple billing addresses per customer).

**Fields:**
- `id` (String, Primary Key)
- `customerId` (String, Foreign Key) - References Customer
- `label` (String, Optional) - Profile label (e.g., "Main Office", "Accounting")
- `billingName` (String, Required) - Billing name
- `billingAddressLine1` (String, Required)
- `billingAddressLine2` (String, Optional)
- `city` (String, Required)
- `state` (String, Required)
- `postalCode` (String, Required)
- `country` (String, Default: "USA")
- `billingEmail` (String, Optional)
- `billingPhone` (String, Optional)
- `businessCardImageUrl` (String, Optional) - OCR-processed business card
- `ocrJson` (JSON, Optional) - OCR extraction data
- `isDefault` (Boolean, Default: false) - Default billing profile
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Customer`
- Has many `Job`
- Has many `Invoice`
- Has many `Quote`

### Job

Represents a work order or job.

**Fields:**
- `id` (String, Primary Key)
- `jobNumber` (String, Optional, Unique) - Human-readable job number (e.g., "24-066")
- `customerId` (String, Foreign Key) - References Customer
- `billingProfileId` (String, Optional, Foreign Key) - References BillingProfile
- `contactName` (String, Optional) - Job site contact
- `contactPhone` (String, Optional)
- `contactEmail` (String, Optional)
- `jobSiteAddressLine1` (String, Required)
- `jobSiteAddressLine2` (String, Optional)
- `city` (String, Required)
- `state` (String, Required)
- `postalCode` (String, Required)
- `country` (String, Default: "USA")
- `status` (String, Default: "lead") - Status: lead, estimating, scheduled, working, complete, invoiced, paid, cancelled
- `tsdRepUserId` (String, Optional) - Assigned representative
- `scheduledFor` (DateTime, Optional) - Scheduled date/time
- `scheduledDuration` (Int, Optional) - Duration in minutes
- `estimatedTravelTime` (Int, Optional) - Travel time in minutes
- `calendarEventId` (String, Optional) - Google Calendar event ID
- `calendarSyncStatus` (String, Optional) - "synced", "pending", "error"
- `notes` (String, Optional, Text) - Job notes
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Customer`
- Belongs to `BillingProfile` (optional)
- Has many `JobMaterial`
- Has many `Invoice`
- Has many `PurchaseOrder`
- Has many `Quote`
- Has many `JobFile`
- Has many `JobAssignment`
- Has many `TimeCard`
- Has many `Receipt`

## Materials & Parts

### Part

Stores parts and materials inventory.

**Fields:**
- `id` (String, Primary Key)
- `name` (String, Required) - Part name
- `partNumber` (String, Optional, Unique) - Part number/SKU
- `category` (String, Required) - Part category
- `description` (String, Optional, Text)
- `defaultUnit` (String, Default: "each") - Unit of measure: "each", "ft", "lb", "roll", etc.
- `isCommon` (Boolean, Default: false) - Frequently used part
- `isTruckStock` (Boolean, Default: false) - Kept in truck stock
- `metadataJson` (JSON, Optional) - Additional metadata
- `importSource` (String, Optional) - Import source identifier
- `importedAt` (DateTime, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Has many `SupplierPart`
- Has many `JobMaterial`

### Supplier

Stores supplier information.

**Fields:**
- `id` (String, Primary Key)
- `name` (String, Required)
- `contactEmail` (String, Optional)
- `contactPhone` (String, Optional)
- `apiConfigJson` (JSON, Optional) - API configuration
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Has many `SupplierPart`
- Has many `PurchaseOrder`
- Has many `SupplierInvoice`

### SupplierPart

Links parts to suppliers with pricing information.

**Fields:**
- `id` (String, Primary Key)
- `partId` (String, Foreign Key) - References Part
- `supplierId` (String, Foreign Key) - References Supplier
- `supplierSku` (String, Required) - Supplier's SKU/part number
- `supplierDescription` (String, Optional, Text)
- `lastCost` (Decimal, Optional) - Last known cost
- `lastCostUpdatedAt` (DateTime, Optional)
- `pricingJson` (JSON, Optional) - Pricing structure
- `isActive` (Boolean, Default: true)
- `importSource` (String, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Part`
- Belongs to `Supplier`

## Financial

### Quote

Customer quotes.

**Fields:**
- `id` (String, Primary Key)
- `quoteNumber` (String, Optional, Unique)
- `jobId` (String, Foreign Key) - References Job
- `billingProfileId` (String, Foreign Key) - References BillingProfile
- `status` (String) - draft, sent, accepted, rejected, expired
- `total` (Decimal) - Total quote amount
- `lineItemsJson` (JSON) - Quote line items
- `notes` (String, Optional, Text)
- `expiresAt` (DateTime, Optional)
- `sentAt` (DateTime, Optional)
- `acceptedAt` (DateTime, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Job`
- Belongs to `BillingProfile`

### Invoice

Customer invoices.

**Fields:**
- `id` (String, Primary Key)
- `invoiceNumber` (String, Optional, Unique)
- `jobId` (String, Foreign Key) - References Job
- `billingProfileId` (String, Foreign Key) - References BillingProfile
- `status` (String) - draft, sent, paid, overdue, cancelled
- `total` (Decimal) - Total invoice amount
- `lineItemsJson` (JSON) - Invoice line items
- `issuedAt` (DateTime, Optional) - Issue date
- `dueDate` (DateTime, Optional) - Due date
- `paidAt` (DateTime, Optional) - Payment date
- `quickbooksId` (String, Optional) - QuickBooks sync ID
- `quickbooksSyncStatus` (String, Optional) - Sync status
- `quickbooksSyncedAt` (DateTime, Optional)
- `notes` (String, Optional, Text)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Job`
- Belongs to `BillingProfile`
- Has many `Payment`

### Payment

Payment records for invoices.

**Fields:**
- `id` (String, Primary Key)
- `invoiceId` (String, Foreign Key) - References Invoice
- `amount` (Decimal) - Payment amount
- `paymentMethod` (String) - Payment method
- `paymentDate` (DateTime) - Payment date
- `referenceNumber` (String, Optional) - Check number, transaction ID, etc.
- `notes` (String, Optional, Text)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Invoice`

### PurchaseOrder

Purchase orders to suppliers.

**Fields:**
- `id` (String, Primary Key)
- `poNumber` (String, Optional, Unique)
- `jobId` (String, Foreign Key) - References Job
- `supplierId` (String, Foreign Key) - References Supplier
- `status` (String) - draft, sent, approved, received, cancelled
- `total` (Decimal) - Total PO amount
- `lineItemsJson` (JSON) - PO line items
- `notes` (String, Optional, Text)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Job`
- Belongs to `Supplier`

## Operations

### Employee

Employee records.

**Fields:**
- `id` (String, Primary Key)
- `name` (String, Required)
- `email` (String, Optional)
- `phone` (String, Optional)
- `isActive` (Boolean, Default: true)
- `metadataJson` (JSON, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Has many `JobAssignment`
- Has many `TimeCard`

### JobAssignment

Assigns employees to jobs.

**Fields:**
- `id` (String, Primary Key)
- `jobId` (String, Foreign Key) - References Job
- `employeeId` (String, Foreign Key) - References Employee
- `role` (String, Optional) - Role on job
- `assignedAt` (DateTime) - Assignment date
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Job`
- Belongs to `Employee`

### TimeCard

Time tracking records.

**Fields:**
- `id` (String, Primary Key)
- `jobId` (String, Foreign Key) - References Job
- `employeeId` (String, Foreign Key) - References Employee
- `startTime` (DateTime) - Start time
- `endTime` (DateTime, Optional) - End time
- `duration` (Int, Optional) - Duration in minutes
- `notes` (String, Optional, Text)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `Job`
- Belongs to `Employee`

## System

### User

System users (for admin dashboard).

**Fields:**
- `id` (String, Primary Key)
- `email` (String, Required, Unique)
- `name` (String, Required)
- `role` (String) - "admin" or "staff"
- `passwordHash` (String, Required) - Hashed password
- `isActive` (Boolean, Default: true)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

### ApiKey

API authentication keys.

**Fields:**
- `id` (String, Primary Key)
- `name` (String, Required) - Key name/description
- `key` (String, Required) - Hashed API key
- `userId` (String, Optional, Foreign Key) - References User
- `permissions` (JSON, Optional) - Key permissions
- `rateLimit` (Int, Optional) - Custom rate limit
- `isActive` (Boolean, Default: true)
- `lastUsedAt` (DateTime, Optional)
- `expiresAt` (DateTime, Optional)
- `createdAt` (DateTime)
- `updatedAt` (DateTime)

**Relationships:**
- Belongs to `User` (optional)

## Relationships Summary

```
Customer
  ├── BillingProfile (1:N)
  └── Job (1:N)

Job
  ├── Customer (N:1)
  ├── BillingProfile (N:1)
  ├── JobMaterial (1:N)
  ├── Invoice (1:N)
  ├── Quote (1:N)
  ├── PurchaseOrder (1:N)
  ├── JobAssignment (1:N)
  ├── TimeCard (1:N)
  └── Receipt (1:N)

Part
  ├── SupplierPart (1:N)
  └── JobMaterial (1:N)

Supplier
  ├── SupplierPart (1:N)
  ├── PurchaseOrder (1:N)
  └── SupplierInvoice (1:N)

Invoice
  ├── Job (N:1)
  ├── BillingProfile (N:1)
  └── Payment (1:N)

Employee
  ├── JobAssignment (1:N)
  └── TimeCard (1:N)
```

## Indexes

Key indexes for performance:
- `Customer.id` (Primary Key)
- `Job.jobNumber` (Unique)
- `Part.partNumber` (Unique)
- `Quote.quoteNumber` (Unique)
- `Invoice.invoiceNumber` (Unique)
- Foreign key indexes on all relationship fields

## Viewing Schema

Use Prisma Studio to view the database:

```bash
cd backend
npx prisma studio
```

This opens a visual database browser at `http://localhost:5555`.

## Migrations

Database schema changes are managed through Prisma migrations:

```bash
# Create migration
npx prisma migrate dev --name migration_name

# Apply migrations
npx prisma migrate deploy

# Reset database (development only)
npx prisma migrate reset
```

## Best Practices

1. **Use transactions** for related operations
2. **Add indexes** for frequently queried fields
3. **Use soft deletes** where appropriate (isActive flags)
4. **Validate data** before database operations
5. **Use foreign keys** to maintain referential integrity
6. **Backup regularly** - especially before migrations

