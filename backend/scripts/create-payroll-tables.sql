-- Create Payroll Tables Manually
-- Run this script if prisma db push fails due to schema conflicts

-- PayrollRun table
CREATE TABLE IF NOT EXISTS "payroll_runs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "run_number" TEXT NOT NULL UNIQUE,
  "period_start" TIMESTAMP(3) NOT NULL,
  "period_end" TIMESTAMP(3) NOT NULL,
  "pay_date" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "total_gross" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "total_deductions" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "total_net" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "employee_count" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "calculated_by" TEXT,
  "calculated_at" TIMESTAMP(3),
  "approved_by" TEXT,
  "approved_at" TIMESTAMP(3),
  "processed_by" TEXT,
  "processed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "payroll_runs_period_start_period_end_idx" ON "payroll_runs"("period_start", "period_end");
CREATE INDEX IF NOT EXISTS "payroll_runs_pay_date_idx" ON "payroll_runs"("pay_date");
CREATE INDEX IF NOT EXISTS "payroll_runs_status_idx" ON "payroll_runs"("status");

-- PayrollEntry table
CREATE TABLE IF NOT EXISTS "payroll_entries" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "payroll_run_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "regular_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "overtime_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "double_time_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "pto_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "sick_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "regular_rate" DECIMAL(10,2) NOT NULL,
  "overtime_rate" DECIMAL(10,2),
  "double_time_rate" DECIMAL(10,2),
  "regular_earnings" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "overtime_earnings" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "double_time_earnings" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "pto_earnings" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "sick_earnings" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "bonus" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "commission" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "gross_pay" DECIMAL(10,2) NOT NULL,
  "federal_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "state_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "local_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "social_security_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "medicare_tax" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "total_taxes" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "total_deductions" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "net_pay" DECIMAL(10,2) NOT NULL,
  "payment_method" TEXT NOT NULL DEFAULT 'direct_deposit',
  "bank_account_id" TEXT,
  "check_number" TEXT,
  "payment_processor" TEXT,
  "payment_processor_id" TEXT,
  "payment_status" TEXT NOT NULL DEFAULT 'pending',
  "paid_at" TIMESTAMP(3),
  "ytd_gross" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "ytd_taxes" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "ytd_deductions" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "ytd_net" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_entries_payroll_run_id_fkey" FOREIGN KEY ("payroll_run_id") REFERENCES "payroll_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "payroll_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "payroll_entries_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "employee_bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "payroll_entries_payroll_run_id_idx" ON "payroll_entries"("payroll_run_id");
CREATE INDEX IF NOT EXISTS "payroll_entries_user_id_idx" ON "payroll_entries"("user_id");
CREATE INDEX IF NOT EXISTS "payroll_entries_payment_status_idx" ON "payroll_entries"("payment_status");

-- PayrollDeduction table
CREATE TABLE IF NOT EXISTS "payroll_deductions" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "payroll_entry_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "description" TEXT,
  "amount" DECIMAL(10,2) NOT NULL,
  "is_pre_tax" BOOLEAN NOT NULL DEFAULT false,
  "is_employer_paid" BOOLEAN NOT NULL DEFAULT false,
  "metadata_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payroll_deductions_payroll_entry_id_fkey" FOREIGN KEY ("payroll_entry_id") REFERENCES "payroll_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "payroll_deductions_payroll_entry_id_idx" ON "payroll_deductions"("payroll_entry_id");
CREATE INDEX IF NOT EXISTS "payroll_deductions_type_idx" ON "payroll_deductions"("type");

-- EmployeeBankAccount table
CREATE TABLE IF NOT EXISTS "employee_bank_accounts" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL,
  "account_type" TEXT NOT NULL,
  "routing_number" TEXT NOT NULL,
  "account_number" TEXT NOT NULL,
  "account_name" TEXT NOT NULL,
  "bank_name" TEXT,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "verified_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_bank_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "employee_bank_accounts_user_id_idx" ON "employee_bank_accounts"("user_id");
CREATE INDEX IF NOT EXISTS "employee_bank_accounts_is_primary_idx" ON "employee_bank_accounts"("is_primary");

-- Update jobs table
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "labor_rate" DECIMAL(10,2);
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "labor_rate_override" BOOLEAN NOT NULL DEFAULT false;

-- Update time_cards table
ALTER TABLE "time_cards" ADD COLUMN IF NOT EXISTS "payroll_entry_id" TEXT;
CREATE INDEX IF NOT EXISTS "time_cards_payroll_entry_id_idx" ON "time_cards"("payroll_entry_id");
ALTER TABLE "time_cards" ADD CONSTRAINT IF NOT EXISTS "time_cards_payroll_entry_id_fkey" FOREIGN KEY ("payroll_entry_id") REFERENCES "payroll_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

