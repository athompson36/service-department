/**
 * Fix Schema Mismatches
 * Adds missing columns to match Prisma schema
 */

import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });

async function fixSchema() {
  console.log('🔧 Fixing Database Schema Mismatches\n');
  console.log('='.repeat(80));

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Add missing columns to users table
    console.log('\n📝 Step 1: Adding missing columns to users table...');
    
    const userColumns = [
      { name: 'employee_id', type: 'text', unique: true },
      { name: 'hire_date', type: 'timestamp without time zone' },
      { name: 'termination_date', type: 'timestamp without time zone' },
      { name: 'hourly_rate', type: 'numeric(10,2)' },
      { name: 'salary', type: 'numeric(10,2)' },
      { name: 'pay_type', type: 'text' },
      { name: 'address_line1', type: 'text' },
      { name: 'address_line2', type: 'text' },
      { name: 'city', type: 'text' },
      { name: 'state', type: 'text' },
      { name: 'postal_code', type: 'text' },
      { name: 'emergency_contact_name', type: 'text' },
      { name: 'emergency_contact_phone', type: 'text' },
      { name: 'quickbooks_employee_id', type: 'text', unique: true },
      { name: 'quickbooks_sync_status', type: 'text' },
      { name: 'quickbooks_synced_at', type: 'timestamp without time zone' },
      { name: 'payroll_json', type: 'jsonb' },
    ];

    for (const col of userColumns) {
      try {
        // Check if column exists
        const checkResult = await client.query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'users' 
          AND column_name = $1;
        `, [col.name]);

        if (checkResult.rows.length === 0) {
          let sql = `ALTER TABLE users ADD COLUMN ${col.name} ${col.type}`;
          if (col.unique) {
            sql += `, ADD CONSTRAINT users_${col.name}_key UNIQUE (${col.name})`;
          }
          await client.query(sql);
          console.log(`   ✅ Added column: ${col.name}`);
        } else {
          console.log(`   ⏭️  Column already exists: ${col.name}`);
        }
      } catch (error: any) {
        if (error.code === '42710') { // duplicate_object
          console.log(`   ⏭️  Constraint already exists: ${col.name}`);
        } else {
          console.error(`   ❌ Error adding ${col.name}:`, error.message);
          throw error;
        }
      }
    }

    // 2. Add missing columns to quotes table
    console.log('\n📝 Step 2: Adding missing columns to quotes table...');
    
    const quoteColumns = [
      { name: 'show_line_items', type: 'boolean', default: 'false' },
    ];

    for (const col of quoteColumns) {
      try {
        const checkResult = await client.query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'quotes' 
          AND column_name = $1;
        `, [col.name]);

        if (checkResult.rows.length === 0) {
          let sql = `ALTER TABLE quotes ADD COLUMN ${col.name} ${col.type}`;
          if (col.default) {
            sql += ` DEFAULT ${col.default}`;
          }
          await client.query(sql);
          console.log(`   ✅ Added column: ${col.name}`);
        } else {
          console.log(`   ⏭️  Column already exists: ${col.name}`);
        }
      } catch (error: any) {
        console.error(`   ❌ Error adding ${col.name}:`, error.message);
        throw error;
      }
    }

    // 3. Add missing columns to invoices table
    console.log('\n📝 Step 3: Adding missing columns to invoices table...');
    
    const invoiceColumns = [
      { name: 'show_line_items', type: 'boolean', default: 'false' },
    ];

    for (const col of invoiceColumns) {
      try {
        const checkResult = await client.query(`
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = 'invoices' 
          AND column_name = $1;
        `, [col.name]);

        if (checkResult.rows.length === 0) {
          let sql = `ALTER TABLE invoices ADD COLUMN ${col.name} ${col.type}`;
          if (col.default) {
            sql += ` DEFAULT ${col.default}`;
          }
          await client.query(sql);
          console.log(`   ✅ Added column: ${col.name}`);
        } else {
          console.log(`   ⏭️  Column already exists: ${col.name}`);
        }
      } catch (error: any) {
        console.error(`   ❌ Error adding ${col.name}:`, error.message);
        throw error;
      }
    }

    await client.query('COMMIT');
    console.log('\n✅ Schema fixes completed successfully!');

  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error fixing schema:', error.message);
    console.error(error.stack);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixSchema();









