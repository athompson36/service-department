# Full System Audit Report

**Generated:** 12/15/2025, 7:23:50 AM

## Summary

- **Total Issues:** 2
- **Total Warnings:** 21
- **Total Info:** 9

## Mobile

### ℹ️  Info (2)

- Found 44 screen components
- Found 27 service files

## Admin

### ❌ Issues (1)

- Missing required dependency: electron

### ℹ️  Info (1)

- Found 13 page components

## Server

### ⚠️  Warnings (19)

- Route bank-accounts.ts may not have authentication
- Route billing-profiles.ts may not have authentication
- Route calendar.ts may not have authentication
- Route compliance.ts may not have authentication
- Route customers.ts may not have authentication
- Route emails.ts may not have authentication
- Route employees.ts may not have authentication
- Route intake.ts may not have authentication
- Route invoices.ts may not have authentication
- Route jobs.ts may not have authentication
- Route parts.ts may not have authentication
- Route payments.ts may not have authentication
- Route purchase-orders.ts may not have authentication
- Route quotes.ts may not have authentication
- Route scheduling.ts may not have authentication
- Route supplier-invoices.ts may not have authentication
- Route supplier-parts.ts may not have authentication
- Route suppliers.ts may not have authentication
- Route transcription.ts may not have authentication

### ℹ️  Info (3)

- Found 31 route files
- Found 30 service files
- Found 6 middleware files

## Database

### ❌ Issues (1)

- Missing model: Payment

### ℹ️  Info (3)

- Found 9 migration directories
- QuickBooks sync fields found in schema
- Plaid integration fields found in schema

## Security

### ⚠️  Warnings (1)

- Mobile app may be using HTTP instead of HTTPS

## Performance

### ⚠️  Warnings (1)

- 5 routes may be missing pagination

