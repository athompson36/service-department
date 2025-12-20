# Database Migration Summary - Payroll System

## Migration Status

✅ **Schema Updated** - Payroll models added to `backend/prisma/schema.prisma`
✅ **Prisma Client Generated** - Backend code updated with new types
⏳ **Migration Pending** - Requires DATABASE_URL environment variable

## New Database Models

### 1. PayrollRun
- Represents a payroll period/run
- Tracks status: draft → calculated → approved → processing → paid
- Stores totals: gross, deductions, net
- Links to multiple PayrollEntry records

### 2. PayrollEntry
- Individual employee pay entries
- Tracks hours: regular, overtime, double-time, PTO, sick
- Calculates earnings, taxes, deductions, net pay
- Links to TimeCard records
- Supports multiple payment methods

### 3. PayrollDeduction
- Benefits, 401k, insurance, etc.
- Pre-tax and post-tax support
- Employer-paid benefits tracking

### 4. EmployeeBankAccount
- Encrypted bank account information
- Direct deposit support
- Primary account designation

### 5. Job Model Updates
- Added `laborRate` field (adjustable per job)
- Added `laborRateOverride` flag

### 6. TimeCard Model Updates
- Added `payrollEntryId` to link time cards to payroll

## Migration Steps

### 1. Set Environment Variables

```bash
cd backend

# Set DATABASE_URL (if not already in .env)
export DATABASE_URL="postgresql://user:password@localhost:5432/service_department"

# Or add to .env file:
echo "DATABASE_URL=postgresql://user:password@localhost:5432/service_department" >> .env
```

### 2. Run Migration

```bash
cd backend

# Generate Prisma client (already done)
npm run db:generate

# Create and apply migration
npm run db:migrate
# Or:
npx prisma migrate dev --name add_payroll_system
```

### 3. Verify Migration

```bash
# Check migration status
npx prisma migrate status

# Open Prisma Studio to verify tables
npm run db:studio
```

## Migration SQL Preview

The migration will create:

```sql
-- PayrollRun table
CREATE TABLE "payroll_runs" (
  id TEXT PRIMARY KEY,
  run_number TEXT UNIQUE NOT NULL,
  period_start TIMESTAMP NOT NULL,
  period_end TIMESTAMP NOT NULL,
  pay_date TIMESTAMP NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  total_gross DECIMAL(10,2) NOT NULL DEFAULT 0,
  total_deductions DECIMAL(10,2) NOT NULL DEFAULT 0,
  total_net DECIMAL(10,2) NOT NULL DEFAULT 0,
  employee_count INTEGER NOT NULL DEFAULT 0,
  -- ... other fields
);

-- PayrollEntry table
CREATE TABLE "payroll_entries" (
  id TEXT PRIMARY KEY,
  payroll_run_id TEXT NOT NULL REFERENCES payroll_runs(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  regular_hours DECIMAL(10,2) NOT NULL DEFAULT 0,
  overtime_hours DECIMAL(10,2) NOT NULL DEFAULT 0,
  -- ... earnings, taxes, deductions fields
  net_pay DECIMAL(10,2) NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'direct_deposit',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  -- ... other fields
);

-- PayrollDeduction table
CREATE TABLE "payroll_deductions" (
  id TEXT PRIMARY KEY,
  payroll_entry_id TEXT NOT NULL REFERENCES payroll_entries(id),
  type TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  is_pre_tax BOOLEAN NOT NULL DEFAULT false,
  -- ... other fields
);

-- EmployeeBankAccount table
CREATE TABLE "employee_bank_accounts" (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  account_type TEXT NOT NULL,
  routing_number TEXT NOT NULL, -- Encrypted
  account_number TEXT NOT NULL, -- Encrypted
  is_primary BOOLEAN NOT NULL DEFAULT false,
  -- ... other fields
);

-- Job table updates
ALTER TABLE "jobs" ADD COLUMN "labor_rate" DECIMAL(10,2);
ALTER TABLE "jobs" ADD COLUMN "labor_rate_override" BOOLEAN NOT NULL DEFAULT false;

-- TimeCard table updates
ALTER TABLE "time_cards" ADD COLUMN "payroll_entry_id" TEXT REFERENCES payroll_entries(id);
CREATE INDEX "time_cards_payroll_entry_id_idx" ON "time_cards"("payroll_entry_id");
```

## Post-Migration Checklist

- [ ] Migration applied successfully
- [ ] All tables created
- [ ] Indexes created
- [ ] Foreign keys established
- [ ] Prisma client regenerated
- [ ] Backend server restarted
- [ ] Test payroll creation
- [ ] Verify encryption for bank accounts

## Rollback (if needed)

```bash
# Rollback last migration
npx prisma migrate resolve --rolled-back <migration_name>

# Or manually drop tables (NOT RECOMMENDED)
# DROP TABLE IF EXISTS payroll_deductions;
# DROP TABLE IF EXISTS payroll_entries;
# DROP TABLE IF EXISTS payroll_runs;
# DROP TABLE IF EXISTS employee_bank_accounts;
# ALTER TABLE jobs DROP COLUMN IF EXISTS labor_rate;
# ALTER TABLE jobs DROP COLUMN IF EXISTS labor_rate_override;
# ALTER TABLE time_cards DROP COLUMN IF EXISTS payroll_entry_id;
```

## Next Steps After Migration

1. **Test Payroll Creation**
   ```bash
   # Use API or test script
   curl -X POST http://localhost:4000/api/payroll/runs \
     -H "Authorization: Bearer $TEST_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "periodStart": "2024-01-01",
       "periodEnd": "2024-01-15",
       "payDate": "2024-01-20"
     }'
   ```

2. **Create Test Employee Bank Account**
   ```bash
   curl -X POST http://localhost:4000/api/employee-bank-accounts \
     -H "Authorization: Bearer $TEST_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "userId": "user-id",
       "accountType": "checking",
       "routingNumber": "123456789",
       "accountNumber": "987654321",
       "accountName": "Test Account",
       "isPrimary": true
     }'
   ```

3. **Run E2E Tests**
   ```bash
   # Run comprehensive test suite
   cd backend
   ./scripts/run-all-e2e-tests.sh
   ```

## Troubleshooting

### Error: DATABASE_URL not found
**Solution:** Set DATABASE_URL environment variable or add to .env file

### Error: Migration already exists
**Solution:** Use `npx prisma migrate dev` to create new migration or `npx prisma migrate deploy` for production

### Error: Foreign key constraint fails
**Solution:** Ensure all referenced tables exist and data is valid

### Error: Column already exists
**Solution:** Migration may have partially applied. Check migration status and resolve conflicts.

