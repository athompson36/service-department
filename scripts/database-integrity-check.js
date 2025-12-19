#!/usr/bin/env node

/**
 * Database Integrity Check Script
 * Validates foreign key relationships, unique constraints, and data consistency
 * 
 * Usage:
 *   node scripts/database-integrity-check.js
 */

const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ Error: DATABASE_URL environment variable is required');
  process.exit(1);
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const issues = [];
const warnings = [];

async function checkForeignKeys() {
  console.log('🔍 Checking foreign key relationships...\n');

  // Check BillingProfile -> Customer
  const orphanedBillingProfiles = await prisma.$queryRaw`
    SELECT id, customer_id 
    FROM billing_profiles 
    WHERE customer_id NOT IN (SELECT id FROM customers)
  `;
  if (orphanedBillingProfiles.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'billing_profiles',
      field: 'customer_id',
      count: orphanedBillingProfiles.length,
      message: `Found ${orphanedBillingProfiles.length} billing profiles with invalid customer_id`,
    });
  }

  // Check Job -> Customer
  const orphanedJobs = await prisma.$queryRaw`
    SELECT id, customer_id 
    FROM jobs 
    WHERE customer_id NOT IN (SELECT id FROM customers)
  `;
  if (orphanedJobs.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'jobs',
      field: 'customer_id',
      count: orphanedJobs.length,
      message: `Found ${orphanedJobs.length} jobs with invalid customer_id`,
    });
  }

  // Check Quote -> Job
  const orphanedQuotes = await prisma.$queryRaw`
    SELECT id, job_id 
    FROM quotes 
    WHERE job_id NOT IN (SELECT id FROM jobs)
  `;
  if (orphanedQuotes.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'quotes',
      field: 'job_id',
      count: orphanedQuotes.length,
      message: `Found ${orphanedQuotes.length} quotes with invalid job_id`,
    });
  }

  // Check Invoice -> Job
  const orphanedInvoices = await prisma.$queryRaw`
    SELECT id, job_id 
    FROM invoices 
    WHERE job_id NOT IN (SELECT id FROM jobs)
  `;
  if (orphanedInvoices.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'invoices',
      field: 'job_id',
      count: orphanedInvoices.length,
      message: `Found ${orphanedInvoices.length} invoices with invalid job_id`,
    });
  }

  // Check JobMaterial -> Job
  const orphanedMaterials = await prisma.$queryRaw`
    SELECT id, job_id 
    FROM job_materials 
    WHERE job_id NOT IN (SELECT id FROM jobs)
  `;
  if (orphanedMaterials.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'job_materials',
      field: 'job_id',
      count: orphanedMaterials.length,
      message: `Found ${orphanedMaterials.length} job materials with invalid job_id`,
    });
  }

  // Check JobMaterial -> Part
  const orphanedPartMaterials = await prisma.$queryRaw`
    SELECT id, part_id 
    FROM job_materials 
    WHERE part_id NOT IN (SELECT id FROM parts)
  `;
  if (orphanedPartMaterials.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'job_materials',
      field: 'part_id',
      count: orphanedPartMaterials.length,
      message: `Found ${orphanedPartMaterials.length} job materials with invalid part_id`,
    });
  }

  // Check TimeCard -> User
  const orphanedTimeCards = await prisma.$queryRaw`
    SELECT id, user_id 
    FROM time_cards 
    WHERE user_id NOT IN (SELECT id FROM users)
  `;
  if (orphanedTimeCards.length > 0) {
    issues.push({
      type: 'foreign_key',
      table: 'time_cards',
      field: 'user_id',
      count: orphanedTimeCards.length,
      message: `Found ${orphanedTimeCards.length} time cards with invalid user_id`,
    });
  }

  console.log(`   ✅ Foreign key checks completed`);
}

async function checkUniqueConstraints() {
  console.log('🔍 Checking unique constraints...\n');

  // Check for duplicate job numbers
  const duplicateJobNumbers = await prisma.$queryRaw`
    SELECT job_number, COUNT(*) as count
    FROM jobs
    WHERE job_number IS NOT NULL
    GROUP BY job_number
    HAVING COUNT(*) > 1
  `;
  if (duplicateJobNumbers.length > 0) {
    issues.push({
      type: 'unique_constraint',
      table: 'jobs',
      field: 'job_number',
      count: duplicateJobNumbers.length,
      message: `Found ${duplicateJobNumbers.length} duplicate job numbers`,
    });
  }

  // Check for duplicate quote numbers
  const duplicateQuoteNumbers = await prisma.$queryRaw`
    SELECT quote_number, COUNT(*) as count
    FROM quotes
    GROUP BY quote_number
    HAVING COUNT(*) > 1
  `;
  if (duplicateQuoteNumbers.length > 0) {
    issues.push({
      type: 'unique_constraint',
      table: 'quotes',
      field: 'quote_number',
      count: duplicateQuoteNumbers.length,
      message: `Found ${duplicateQuoteNumbers.length} duplicate quote numbers`,
    });
  }

  // Check for duplicate invoice numbers
  const duplicateInvoiceNumbers = await prisma.$queryRaw`
    SELECT invoice_number, COUNT(*) as count
    FROM invoices
    GROUP BY invoice_number
    HAVING COUNT(*) > 1
  `;
  if (duplicateInvoiceNumbers.length > 0) {
    issues.push({
      type: 'unique_constraint',
      table: 'invoices',
      field: 'invoice_number',
      count: duplicateInvoiceNumbers.length,
      message: `Found ${duplicateInvoiceNumbers.length} duplicate invoice numbers`,
    });
  }

  // Check for duplicate customer emails
  const duplicateEmails = await prisma.$queryRaw`
    SELECT primary_email, COUNT(*) as count
    FROM customers
    WHERE primary_email IS NOT NULL
    GROUP BY primary_email
    HAVING COUNT(*) > 1
  `;
  if (duplicateEmails.length > 0) {
    warnings.push({
      type: 'data_quality',
      table: 'customers',
      field: 'primary_email',
      count: duplicateEmails.length,
      message: `Found ${duplicateEmails.length} customers with duplicate emails (not enforced as unique)`,
    });
  }

  console.log(`   ✅ Unique constraint checks completed`);
}

async function checkDataConsistency() {
  console.log('🔍 Checking data consistency...\n');

  // Check for jobs without customers
  const jobsWithoutCustomers = await prisma.job.count({
    where: {
      customer: null,
    },
  });
  if (jobsWithoutCustomers > 0) {
    issues.push({
      type: 'data_consistency',
      table: 'jobs',
      message: `Found ${jobsWithoutCustomers} jobs without valid customer relationship`,
    });
  }

  // Check for quotes without jobs
  const quotesWithoutJobs = await prisma.quote.count({
    where: {
      job: null,
    },
  });
  if (quotesWithoutJobs > 0) {
    issues.push({
      type: 'data_consistency',
      table: 'quotes',
      message: `Found ${quotesWithoutJobs} quotes without valid job relationship`,
    });
  }

  // Check for invoices without jobs
  const invoicesWithoutJobs = await prisma.invoice.count({
    where: {
      job: null,
    },
  });
  if (invoicesWithoutJobs > 0) {
    issues.push({
      type: 'data_consistency',
      table: 'invoices',
      message: `Found ${invoicesWithoutJobs} invoices without valid job relationship`,
    });
  }

  // Check for time cards without clock out
  const openTimeCards = await prisma.timeCard.count({
    where: {
      clockOutAt: null,
    },
  });
  if (openTimeCards > 0) {
    warnings.push({
      type: 'data_quality',
      table: 'time_cards',
      message: `Found ${openTimeCards} time cards without clock out (may be active)`,
    });
  }

  // Check for negative amounts
  const negativeInvoices = await prisma.$queryRaw`
    SELECT id, invoice_number, total
    FROM invoices
    WHERE total < 0
  `;
  if (negativeInvoices.length > 0) {
    warnings.push({
      type: 'data_quality',
      table: 'invoices',
      message: `Found ${negativeInvoices.length} invoices with negative total`,
    });
  }

  console.log(`   ✅ Data consistency checks completed`);
}

async function checkNullConstraints() {
  console.log('🔍 Checking required fields...\n');

  // Check for customers without names
  const customersWithoutNames = await prisma.customer.count({
    where: {
      name: null,
    },
  });
  if (customersWithoutNames > 0) {
    issues.push({
      type: 'null_constraint',
      table: 'customers',
      field: 'name',
      count: customersWithoutNames,
      message: `Found ${customersWithoutNames} customers without names`,
    });
  }

  // Check for jobs without addresses
  const jobsWithoutAddresses = await prisma.job.count({
    where: {
      OR: [
        { jobSiteAddressLine1: null },
        { city: null },
        { state: null },
        { postalCode: null },
      ],
    },
  });
  if (jobsWithoutAddresses > 0) {
    warnings.push({
      type: 'data_quality',
      table: 'jobs',
      message: `Found ${jobsWithoutAddresses} jobs with incomplete address information`,
    });
  }

  console.log(`   ✅ Required field checks completed`);
}

async function generateReport() {
  console.log('\n' + '='.repeat(80));
  console.log('DATABASE INTEGRITY CHECK REPORT');
  console.log('='.repeat(80));
  console.log();

  if (issues.length === 0 && warnings.length === 0) {
    console.log('✅ No issues found! Database integrity is good.');
    console.log();
    return;
  }

  if (issues.length > 0) {
    console.log(`🔴 CRITICAL ISSUES (${issues.length}):`);
    console.log('-'.repeat(80));
    issues.forEach((issue, index) => {
      console.log(`\n${index + 1}. ${issue.type.toUpperCase()}: ${issue.table}`);
      if (issue.field) {
        console.log(`   Field: ${issue.field}`);
      }
      console.log(`   ${issue.message}`);
    });
    console.log();
  }

  if (warnings.length > 0) {
    console.log(`🟡 WARNINGS (${warnings.length}):`);
    console.log('-'.repeat(80));
    warnings.forEach((warning, index) => {
      console.log(`\n${index + 1}. ${warning.type.toUpperCase()}: ${warning.table}`);
      if (warning.field) {
        console.log(`   Field: ${warning.field}`);
      }
      console.log(`   ${warning.message}`);
    });
    console.log();
  }

  console.log('='.repeat(80));
  console.log('SUMMARY');
  console.log('='.repeat(80));
  console.log(`Critical Issues: ${issues.length}`);
  console.log(`Warnings: ${warnings.length}`);
  console.log();
}

async function main() {
  try {
    console.log('🔍 Database Integrity Check');
    console.log('='.repeat(80));
    console.log();

    await checkForeignKeys();
    await checkUniqueConstraints();
    await checkDataConsistency();
    await checkNullConstraints();

    await generateReport();

    if (issues.length > 0) {
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error running integrity check:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();

