/**
 * Verify Database Schema and Code Endpoint Integrity
 * Compares database schema with Prisma schema and checks all endpoints
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

interface ColumnInfo {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

interface TableInfo {
  table_name: string;
  columns: ColumnInfo[];
}

async function getDatabaseSchema(): Promise<TableInfo[]> {
  const tables = await pool.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_type = 'BASE TABLE'
    AND table_name NOT LIKE '_prisma%'
    ORDER BY table_name;
  `);

  const schema: TableInfo[] = [];

  for (const row of tables.rows) {
    const tableName = row.table_name;
    const columns = await pool.query(`
      SELECT 
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = $1
      ORDER BY ordinal_position;
    `, [tableName]);

    schema.push({
      table_name: tableName,
      columns: columns.rows.map((col: any) => ({
        column_name: col.column_name,
        data_type: col.data_type,
        is_nullable: col.is_nullable,
        column_default: col.column_default,
      })),
    });
  }

  return schema;
}

async function getPrismaModels(): Promise<Map<string, Set<string>>> {
  const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
  const schemaContent = fs.readFileSync(schemaPath, 'utf-8');
  
  const models = new Map<string, Set<string>>();
  let currentModel: string | null = null;
  let currentFields = new Set<string>();

  const lines = schemaContent.split('\n');
  for (const line of lines) {
    const modelMatch = line.match(/^model\s+(\w+)\s*{/);
    if (modelMatch) {
      if (currentModel) {
        models.set(currentModel, currentFields);
      }
      currentModel = modelMatch[1];
      currentFields = new Set<string>();
      continue;
    }

    if (currentModel && line.trim() && !line.trim().startsWith('//') && !line.trim().startsWith('@@')) {
      // Extract field name (before @ or {)
      const fieldMatch = line.match(/^\s*(\w+)\s+/);
      if (fieldMatch) {
        const fieldName = fieldMatch[1];
        // Check if it has @map to get the actual column name
        const mapMatch = line.match(/@map\("([^"]+)"\)/);
        if (mapMatch) {
          currentFields.add(mapMatch[1]);
        } else {
          // Convert camelCase to snake_case
          const snakeCase = fieldName.replace(/([A-Z])/g, '_$1').toLowerCase();
          currentFields.add(snakeCase);
        }
      }
    }

    if (line.trim() === '}') {
      if (currentModel) {
        models.set(currentModel, currentFields);
        currentModel = null;
        currentFields = new Set<string>();
      }
    }
  }

  return models;
}

function mapTableNameToModel(tableName: string): string {
  // Convert snake_case table name to PascalCase model name
  return tableName
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

async function verifyIntegrity() {
  console.log('🔍 Verifying Database Schema and Code Endpoint Integrity\n');
  console.log('='.repeat(80));

  try {
    // Get database schema
    console.log('\n📊 Step 1: Fetching database schema...');
    const dbSchema = await getDatabaseSchema();
    console.log(`   ✅ Found ${dbSchema.length} tables in database`);

    // Get Prisma schema
    console.log('\n📋 Step 2: Parsing Prisma schema...');
    const prismaModels = await getPrismaModels();
    console.log(`   ✅ Found ${prismaModels.size} models in Prisma schema`);

    // Compare schemas
    console.log('\n🔍 Step 3: Comparing schemas...\n');
    const issues: string[] = [];
    const warnings: string[] = [];

    // Check each table in database
    for (const table of dbSchema) {
      const modelName = mapTableNameToModel(table.table_name);
      const prismaFields = prismaModels.get(modelName);

      if (!prismaFields) {
        warnings.push(`⚠️  Table "${table.table_name}" exists in DB but no model "${modelName}" in Prisma schema`);
        continue;
      }

      const dbColumns = new Set(table.columns.map(col => col.column_name));
      
      // Check for missing columns in Prisma
      for (const column of table.columns) {
        if (!prismaFields.has(column.column_name)) {
          issues.push(`❌ Column "${table.table_name}.${column.column_name}" exists in DB but not in Prisma model "${modelName}"`);
        }
      }

      // Check for missing columns in database
      for (const field of prismaFields) {
        if (!dbColumns.has(field)) {
          issues.push(`❌ Field "${modelName}.${field}" exists in Prisma but not in database table "${table.table_name}"`);
        }
      }
    }

    // Check for Prisma models without database tables
    for (const [modelName, fields] of prismaModels.entries()) {
      const tableName = modelName
        .replace(/([A-Z])/g, '_$1')
        .toLowerCase()
        .substring(1); // Remove leading underscore
      
      const dbTable = dbSchema.find(t => t.table_name === tableName);
      if (!dbTable) {
        warnings.push(`⚠️  Model "${modelName}" exists in Prisma but no table "${tableName}" in database`);
      }
    }

    // Test Prisma queries
    console.log('\n🧪 Step 4: Testing Prisma queries...\n');
    const queryTests: { model: string; test: () => Promise<void> }[] = [
      {
        model: 'User',
        test: async () => {
          await prisma.user.findFirst({ take: 1 });
        },
      },
      {
        model: 'Customer',
        test: async () => {
          await prisma.customer.findFirst({ take: 1 });
        },
      },
      {
        model: 'Job',
        test: async () => {
          await prisma.job.findFirst({ take: 1 });
        },
      },
      {
        model: 'Quote',
        test: async () => {
          await prisma.quote.findFirst({ take: 1 });
        },
      },
      {
        model: 'Invoice',
        test: async () => {
          await prisma.invoice.findFirst({ take: 1 });
        },
      },
      {
        model: 'PurchaseOrder',
        test: async () => {
          await prisma.purchaseOrder.findFirst({ take: 1 });
        },
      },
      {
        model: 'SupplierInvoice',
        test: async () => {
          await prisma.supplierInvoice.findFirst({ take: 1 });
        },
      },
      {
        model: 'Part',
        test: async () => {
          await prisma.part.findFirst({ take: 1 });
        },
      },
      {
        model: 'Supplier',
        test: async () => {
          await prisma.supplier.findFirst({ take: 1 });
        },
      },
      {
        model: 'BillingProfile',
        test: async () => {
          await prisma.billingProfile.findFirst({ take: 1 });
        },
      },
      {
        model: 'ComplianceItem',
        test: async () => {
          await prisma.complianceItem.findFirst({ take: 1 });
        },
      },
      {
        model: 'BankAccount',
        test: async () => {
          await prisma.bankAccount.findFirst({ take: 1 });
        },
      },
      {
        model: 'ApiKey',
        test: async () => {
          await prisma.apiKey.findFirst({ take: 1 });
        },
      },
    ];

    const queryErrors: string[] = [];
    for (const { model, test } of queryTests) {
      try {
        await test();
        console.log(`   ✅ ${model} - Query successful`);
      } catch (error: any) {
        const errorMsg = `${model} - Query failed: ${error.message}`;
        console.log(`   ❌ ${errorMsg}`);
        queryErrors.push(errorMsg);
      }
    }

    // Summary
    console.log('\n' + '='.repeat(80));
    console.log('\n📊 INTEGRITY REPORT\n');

    if (issues.length === 0 && warnings.length === 0 && queryErrors.length === 0) {
      console.log('✅ PERFECT INTEGRITY!');
      console.log('   - All database tables match Prisma models');
      console.log('   - All columns match between database and Prisma');
      console.log('   - All Prisma queries work correctly');
    } else {
      if (issues.length > 0) {
        console.log(`\n❌ CRITICAL ISSUES (${issues.length}):`);
        issues.forEach(issue => console.log(`   ${issue}`));
      }

      if (warnings.length > 0) {
        console.log(`\n⚠️  WARNINGS (${warnings.length}):`);
        warnings.forEach(warning => console.log(`   ${warning}`));
      }

      if (queryErrors.length > 0) {
        console.log(`\n❌ QUERY ERRORS (${queryErrors.length}):`);
        queryErrors.forEach(error => console.log(`   ${error}`));
      }
    }

    console.log('\n' + '='.repeat(80));

  } catch (error: any) {
    console.error('\n❌ Error during verification:', error.message);
    console.error(error.stack);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

verifyIntegrity();









