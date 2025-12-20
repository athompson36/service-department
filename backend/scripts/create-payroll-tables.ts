/**
 * Create Payroll Tables via Prisma
 * This script creates payroll tables directly using Prisma's executeRaw
 */

import prisma from '../src/lib/prisma';

async function createPayrollTables() {
  try {
    console.log('Creating payroll tables...');

    // Create PayrollRun table
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS payroll_runs (
        id TEXT PRIMARY KEY,
        run_number TEXT UNIQUE NOT NULL,
        period_start TIMESTAMP NOT NULL,
        period_end TIMESTAMP NOT NULL,
        pay_date TIMESTAMP NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        total_gross DECIMAL(10,2) DEFAULT 0,
        total_deductions DECIMAL(10,2) DEFAULT 0,
        total_net DECIMAL(10,2) DEFAULT 0,
        employee_count INTEGER DEFAULT 0,
        notes TEXT,
        calculated_by TEXT,
        calculated_at TIMESTAMP,
        approved_by TEXT,
        approved_at TIMESTAMP,
        processed_by TEXT,
        processed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    console.log('✅ Created payroll_runs table');

    // Create indexes for payroll_runs
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_runs_period_idx ON payroll_runs(period_start, period_end)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_runs_pay_date_idx ON payroll_runs(pay_date)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_runs_status_idx ON payroll_runs(status)`;

    // Create EmployeeBankAccount table (needed before PayrollEntry)
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS employee_bank_accounts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        account_type TEXT NOT NULL,
        routing_number TEXT NOT NULL,
        account_number TEXT NOT NULL,
        account_name TEXT NOT NULL,
        bank_name TEXT,
        is_primary BOOLEAN DEFAULT false,
        is_active BOOLEAN DEFAULT true,
        verified_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    console.log('✅ Created employee_bank_accounts table');

    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS employee_bank_accounts_user_id_idx ON employee_bank_accounts(user_id)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS employee_bank_accounts_is_primary_idx ON employee_bank_accounts(is_primary)`;

    // Create PayrollEntry table
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS payroll_entries (
        id TEXT PRIMARY KEY,
        payroll_run_id TEXT NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        regular_hours DECIMAL(10,2) DEFAULT 0,
        overtime_hours DECIMAL(10,2) DEFAULT 0,
        double_time_hours DECIMAL(10,2) DEFAULT 0,
        pto_hours DECIMAL(10,2) DEFAULT 0,
        sick_hours DECIMAL(10,2) DEFAULT 0,
        regular_rate DECIMAL(10,2) NOT NULL,
        overtime_rate DECIMAL(10,2),
        double_time_rate DECIMAL(10,2),
        regular_earnings DECIMAL(10,2) DEFAULT 0,
        overtime_earnings DECIMAL(10,2) DEFAULT 0,
        double_time_earnings DECIMAL(10,2) DEFAULT 0,
        pto_earnings DECIMAL(10,2) DEFAULT 0,
        sick_earnings DECIMAL(10,2) DEFAULT 0,
        bonus DECIMAL(10,2) DEFAULT 0,
        commission DECIMAL(10,2) DEFAULT 0,
        gross_pay DECIMAL(10,2) NOT NULL,
        federal_tax DECIMAL(10,2) DEFAULT 0,
        state_tax DECIMAL(10,2) DEFAULT 0,
        local_tax DECIMAL(10,2) DEFAULT 0,
        social_security_tax DECIMAL(10,2) DEFAULT 0,
        medicare_tax DECIMAL(10,2) DEFAULT 0,
        total_taxes DECIMAL(10,2) DEFAULT 0,
        total_deductions DECIMAL(10,2) DEFAULT 0,
        net_pay DECIMAL(10,2) NOT NULL,
        payment_method TEXT DEFAULT 'direct_deposit',
        bank_account_id TEXT REFERENCES employee_bank_accounts(id) ON DELETE SET NULL,
        check_number TEXT,
        payment_processor TEXT,
        payment_processor_id TEXT,
        payment_status TEXT DEFAULT 'pending',
        paid_at TIMESTAMP,
        ytd_gross DECIMAL(10,2) DEFAULT 0,
        ytd_taxes DECIMAL(10,2) DEFAULT 0,
        ytd_deductions DECIMAL(10,2) DEFAULT 0,
        ytd_net DECIMAL(10,2) DEFAULT 0,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    console.log('✅ Created payroll_entries table');

    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_entries_payroll_run_id_idx ON payroll_entries(payroll_run_id)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_entries_user_id_idx ON payroll_entries(user_id)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_entries_payment_status_idx ON payroll_entries(payment_status)`;

    // Create PayrollDeduction table
    await prisma.$executeRaw`
      CREATE TABLE IF NOT EXISTS payroll_deductions (
        id TEXT PRIMARY KEY,
        payroll_entry_id TEXT NOT NULL REFERENCES payroll_entries(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        description TEXT,
        amount DECIMAL(10,2) NOT NULL,
        is_pre_tax BOOLEAN DEFAULT false,
        is_employer_paid BOOLEAN DEFAULT false,
        metadata_json JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    console.log('✅ Created payroll_deductions table');

    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_deductions_payroll_entry_id_idx ON payroll_deductions(payroll_entry_id)`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS payroll_deductions_type_idx ON payroll_deductions(type)`;

    // Update jobs table
    await prisma.$executeRaw`ALTER TABLE jobs ADD COLUMN IF NOT EXISTS labor_rate DECIMAL(10,2)`;
    await prisma.$executeRaw`ALTER TABLE jobs ADD COLUMN IF NOT EXISTS labor_rate_override BOOLEAN DEFAULT false`;
    console.log('✅ Updated jobs table');

    // Update time_cards table
    await prisma.$executeRaw`ALTER TABLE time_cards ADD COLUMN IF NOT EXISTS payroll_entry_id TEXT`;
    await prisma.$executeRaw`CREATE INDEX IF NOT EXISTS time_cards_payroll_entry_id_idx ON time_cards(payroll_entry_id)`;
    
    // Add foreign key constraint if it doesn't exist
    const fkExists = await prisma.$queryRaw<Array<{count: bigint}>>`
      SELECT COUNT(*) as count
      FROM pg_constraint
      WHERE conname = 'time_cards_payroll_entry_id_fkey'
    `;
    
    if (fkExists[0].count === BigInt(0)) {
      await prisma.$executeRaw`
        ALTER TABLE time_cards
        ADD CONSTRAINT time_cards_payroll_entry_id_fkey
        FOREIGN KEY (payroll_entry_id) REFERENCES payroll_entries(id) ON DELETE SET NULL
      `;
    }
    console.log('✅ Updated time_cards table');

    console.log('\n✅ All payroll tables created successfully!');
  } catch (error: any) {
    console.error('❌ Error creating tables:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

createPayrollTables()
  .then(() => {
    console.log('Migration complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });

