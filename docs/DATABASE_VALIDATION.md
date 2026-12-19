# Database Validation

This document describes the database-level validation constraints implemented in the service-department application.

## Overview

Database-level validation ensures data integrity at the database layer, providing an additional layer of protection beyond application-level validation. These constraints are enforced by PostgreSQL and cannot be bypassed by application code.

## Validation Types

### 1. Format Validations

#### Email Format
- **Tables**: `customers`, `billing_profiles`, `jobs`, `users`
- **Constraint**: Validates email addresses using regex pattern
- **Pattern**: `^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$`

#### Phone Format
- **Tables**: `customers`, `billing_profiles`, `jobs`, `users`
- **Constraint**: Validates phone numbers (international or US format)
- **Patterns**: 
  - International: `^\+?[1-9]\d{1,14}$`
  - US Format: `^[\d\s\-\(\)]+$`

#### Postal Code Format
- **Tables**: `billing_profiles`, `jobs`, `users`
- **Constraint**: Validates US ZIP codes or international postal codes
- **Patterns**:
  - US ZIP: `^\d{5}(-\d{4})?$`
  - International: `^[A-Z0-9\s-]+$`

#### Job Number Format
- **Table**: `jobs`
- **Constraint**: Validates job number format (e.g., "24-066")
- **Pattern**: `^\d{2}-\d{3}$`

#### Quote Number Format
- **Table**: `quotes`
- **Constraint**: Validates quote number format (e.g., "Q24-066")
- **Pattern**: `^Q\d{2}-\d{3}$`

#### Invoice Number Format
- **Table**: `invoices`
- **Constraint**: Validates invoice number format (e.g., "INV-24-066")
- **Pattern**: `^INV-\d{2}-\d{3}$`

### 2. Enum Validations

#### Job Status
- **Table**: `jobs`
- **Valid Values**: `lead`, `estimating`, `scheduled`, `working`, `complete`, `invoiced`, `paid`, `cancelled`

#### Quote Status
- **Table**: `quotes`
- **Valid Values**: `draft`, `pending_approval`, `approved`, `sent`, `accepted`, `rejected`, `expired`

#### Invoice Status
- **Table**: `invoices`
- **Valid Values**: `draft`, `sent`, `paid`, `overdue`, `cancelled`, `partially_paid`

#### Supplier Invoice Status
- **Table**: `supplier_invoices`
- **Valid Values**: `pending`, `paid`, `overdue`, `cancelled`, `partially_paid`

#### User Role
- **Table**: `users`
- **Valid Values**: `admin`, `staff`

#### Bank Transaction Type
- **Table**: `bank_transactions`
- **Valid Values**: `credit`, `debit`

#### Purchase Order Status
- **Table**: `purchase_orders`
- **Valid Values**: `draft`, `pending_approval`, `approved`, `ordered`, `received`, `cancelled`

### 3. Range Validations

#### Non-Negative Numbers
- **Tables**: `quotes`, `invoices`, `supplier_invoices`, `job_materials`
- **Fields**: `subtotal`, `tax`, `total`, `amount_paid`, `unit_price`, etc.
- **Constraint**: Value must be >= 0

#### Positive Numbers
- **Tables**: `bank_transactions`, `time_cards`, `job_materials`, `receipts`
- **Fields**: `amount`, `hours`, `quantity`, etc.
- **Constraint**: Value must be > 0

#### Percentage Range
- **Table**: `quotes`
- **Field**: `material_markup`
- **Constraint**: Value must be between 0 and 1000

#### Confidence Score Range
- **Table**: `receipts`
- **Field**: `confidence_score`
- **Constraint**: Value must be between 0 and 100

#### Match Confidence Range
- **Table**: `bank_transactions`
- **Field**: `match_confidence`
- **Constraint**: Value must be between 0 and 100

### 4. Length Validations

#### String Length
- **Tables**: `customers`, `billing_profiles`, `users`, `parts`
- **Fields**: `name`, `city`, `billing_name`, `category`
- **Constraints**: Minimum and maximum character lengths enforced

### 5. Date Validations

#### Future Date Validation
- **Table**: `quotes`
- **Field**: `expires_at`
- **Constraint**: Expiration date must be in the future (after creation date)

#### Date Range Validation
- **Tables**: `invoices`, `supplier_invoices`
- **Fields**: `due_date`, `paid_at`
- **Constraint**: Due date and paid date must be after creation date

#### Time Range Validation
- **Table**: `time_cards`
- **Fields**: `clock_in`, `clock_out`
- **Constraint**: Clock out must be after clock in

#### Termination Date Validation
- **Table**: `users`
- **Fields**: `hire_date`, `termination_date`
- **Constraint**: Termination date must be after hire date

### 6. Business Logic Validations

#### Amount Paid Validation
- **Tables**: `invoices`, `supplier_invoices`
- **Constraint**: Amount paid cannot exceed total amount

#### Unit Validation
- **Table**: `parts`
- **Field**: `default_unit`
- **Valid Values**: `each`, `ft`, `lb`, `roll`, `sqft`, `gal`, `box`, `case`, `unit`

## Applying Validations

### Using the Script

Run the validation application script:

```bash
npm run db:validate:apply
```

This script will:
1. Read the SQL migration file
2. Apply each constraint to the database
3. Skip constraints that already exist
4. Report any errors

### Manual Application

You can also apply the constraints manually by running the SQL file:

```bash
psql -d your_database -f backend/prisma/migrations/add_database_validations.sql
```

## Validation Utilities

The `databaseValidation.ts` utility provides helper functions for validating data before database operations:

```typescript
import { validateEmail, validatePhone, validatePostalCode } from '../utils/databaseValidation';

// Validate email
if (!validateEmail(email)) {
  throw new Error('Invalid email format');
}

// Validate phone
if (!validatePhone(phone)) {
  throw new Error('Invalid phone format');
}

// Validate postal code
if (!validatePostalCode(postalCode)) {
  throw new Error('Invalid postal code format');
}
```

### Available Functions

- `validateEmail(email)` - Email format validation
- `validatePhone(phone)` - Phone format validation
- `validatePostalCode(postalCode)` - Postal code validation
- `validateJobNumber(jobNumber)` - Job number format validation
- `validateQuoteNumber(quoteNumber)` - Quote number format validation
- `validateInvoiceNumber(invoiceNumber)` - Invoice number format validation
- `validateStatus(status, validStatuses)` - Status enum validation
- `validateNonNegative(value)` - Non-negative number validation
- `validatePositive(value)` - Positive number validation
- `validateRange(value, min, max)` - Range validation
- `validateLength(value, min, max)` - String length validation
- `validateDateRange(startDate, endDate)` - Date range validation
- `validateFutureDate(date)` - Future date validation
- `checkTableConstraints(tableName)` - Get constraints for a table
- `validateDataAgainstConstraints(tableName, data)` - Validate data against all constraints
- `getAllConstraints()` - Get all database constraints

## Error Handling

When a database constraint is violated, PostgreSQL will raise an error. The application should catch these errors and provide user-friendly error messages:

```typescript
try {
  await prisma.customer.create({ data: customerData });
} catch (error) {
  if (error.code === '23514') { // Check constraint violation
    // Handle constraint violation
    throw new ValidationError('Data validation failed');
  }
  throw error;
}
```

## Best Practices

1. **Use Application-Level Validation First**: Validate data in the application layer before attempting database operations to provide better error messages.

2. **Database Constraints as Safety Net**: Database constraints serve as a final safety net to prevent invalid data from being stored.

3. **Consistent Validation**: Use the same validation logic in both application and database layers.

4. **Error Messages**: Provide clear, user-friendly error messages when constraints are violated.

5. **Testing**: Test constraint violations to ensure proper error handling.

## Maintenance

### Adding New Constraints

1. Add the constraint SQL to `backend/prisma/migrations/add_database_validations.sql`
2. Add corresponding validation functions to `backend/src/utils/databaseValidation.ts`
3. Run `npm run db:validate:apply` to apply the constraints
4. Update this documentation

### Removing Constraints

1. Remove the constraint SQL from the migration file
2. Create a new migration to drop the constraint:
   ```sql
   ALTER TABLE table_name DROP CONSTRAINT constraint_name;
   ```
3. Update this documentation

## Troubleshooting

### Constraint Already Exists

If you see "constraint already exists" errors, the constraint is already applied. The script will skip these automatically.

### Constraint Violation Errors

If you see constraint violation errors when inserting/updating data:
1. Check the constraint definition
2. Verify the data being inserted/updated
3. Use the validation utilities to check data before database operations

### Performance Impact

Database constraints have minimal performance impact. They are enforced at the database level and are highly optimized.

## Related Documentation

- [Database Schema](../backend/prisma/schema.prisma)
- [Database Management](./DATABASE_MANAGEMENT.md)
- [Validation Utilities](../backend/src/utils/databaseValidation.ts)

