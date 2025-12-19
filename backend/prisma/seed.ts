/**
 * Database Seed Script
 * Populates the database with initial data for development and testing
 * 
 * Usage:
 *   npx prisma db seed
 *   or
 *   npx ts-node prisma/seed.ts
 */

import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting database seed...\n');

  // Check if data already exists
  const existingCustomers = await prisma.customer.count();
  if (existingCustomers > 0) {
    console.log('⚠️  Database already contains data. Skipping seed.');
    console.log(`   Found ${existingCustomers} customers.`);
    console.log('   To reseed, clear the database first.\n');
    return;
  }

  try {
    // Create sample customers
    console.log('📝 Creating sample customers...');
    const customer1 = await prisma.customer.create({
      data: {
        name: 'Acme Corporation',
        phone: '555-0100',
        primaryEmail: 'contact@acme.com',
        notes: 'Large commercial client',
      },
    });

    const customer2 = await prisma.customer.create({
      data: {
        name: 'Smith Residence',
        phone: '555-0200',
        primaryEmail: 'smith@example.com',
        notes: 'Residential customer',
      },
    });

    const customer3 = await prisma.customer.create({
      data: {
        name: 'Johnson Industries',
        phone: '555-0300',
        primaryEmail: 'info@johnson.com',
      },
    });

    console.log(`   ✅ Created ${await prisma.customer.count()} customers`);

    // Create billing profiles
    console.log('📝 Creating billing profiles...');
    await prisma.billingProfile.create({
      data: {
        customerId: customer1.id,
        label: 'Main Office',
        billingName: 'Acme Corporation',
        billingAddressLine1: '123 Business St',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'USA',
        billingEmail: 'billing@acme.com',
        billingPhone: '555-0101',
        isDefault: true,
      },
    });

    await prisma.billingProfile.create({
      data: {
        customerId: customer2.id,
        label: 'Home',
        billingName: 'John Smith',
        billingAddressLine1: '456 Residential Ave',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62702',
        country: 'USA',
        billingEmail: 'smith@example.com',
        isDefault: true,
      },
    });

    console.log(`   ✅ Created ${await prisma.billingProfile.count()} billing profiles`);

    // Create sample parts
    console.log('📝 Creating sample parts...');
    const parts = [
      { name: 'Copper Wire 12 AWG', partNumber: 'CW-12', category: 'Electrical', defaultUnit: 'ft' },
      { name: 'PVC Pipe 1/2"', partNumber: 'PVC-1/2', category: 'Plumbing', defaultUnit: 'ft' },
      { name: 'Drywall Sheet 4x8', partNumber: 'DW-4x8', category: 'Materials', defaultUnit: 'each' },
      { name: 'Paint Brush 2"', partNumber: 'PB-2', category: 'Tools', defaultUnit: 'each' },
      { name: 'Screw #8 1"', partNumber: 'SC-8-1', category: 'Hardware', defaultUnit: 'each' },
    ];

    for (const part of parts) {
      await prisma.part.create({ data: part });
    }

    console.log(`   ✅ Created ${await prisma.part.count()} parts`);

    // Create sample suppliers
    console.log('📝 Creating sample suppliers...');
    const supplier1 = await prisma.supplier.create({
      data: {
        name: 'ABC Supply Co',
        contactEmail: 'orders@abcsupply.com',
        contactPhone: '555-1000',
      },
    });

    const supplier2 = await prisma.supplier.create({
      data: {
        name: 'XYZ Materials',
        contactEmail: 'sales@xyzmaterials.com',
        contactPhone: '555-2000',
      },
    });

    console.log(`   ✅ Created ${await prisma.supplier.count()} suppliers`);

    // Create sample jobs
    console.log('📝 Creating sample jobs...');
    const job1 = await prisma.job.create({
      data: {
        jobNumber: '24-001',
        customerId: customer1.id,
        contactName: 'Jane Doe',
        contactPhone: '555-0101',
        contactEmail: 'jane@acme.com',
        jobSiteAddressLine1: '123 Business St',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'USA',
        status: 'scheduled',
        scheduledFor: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        scheduledDuration: 240, // 4 hours
        notes: 'Office renovation project',
      },
    });

    const job2 = await prisma.job.create({
      data: {
        jobNumber: '24-002',
        customerId: customer2.id,
        contactName: 'John Smith',
        contactPhone: '555-0200',
        jobSiteAddressLine1: '456 Residential Ave',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62702',
        country: 'USA',
        status: 'working',
        notes: 'Kitchen remodel',
      },
    });

    const job3 = await prisma.job.create({
      data: {
        jobNumber: '24-003',
        customerId: customer3.id,
        jobSiteAddressLine1: '789 Industrial Blvd',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62703',
        country: 'USA',
        status: 'complete',
        notes: 'Completed installation',
      },
    });

    console.log(`   ✅ Created ${await prisma.job.count()} jobs`);

    // Create sample quotes
    console.log('📝 Creating sample quotes...');
    await prisma.quote.create({
      data: {
        jobId: job1.id,
        quoteNumber: 'Q24-001',
        status: 'sent',
        subtotal: 5000.00,
        tax: 400.00,
        total: 5400.00,
        lineItemsJson: [
          { description: 'Labor', quantity: 40, unitPrice: 75.00, total: 3000.00 },
          { description: 'Materials', quantity: 1, unitPrice: 2000.00, total: 2000.00 },
        ],
        sentAt: new Date(),
      },
    });

    await prisma.quote.create({
      data: {
        jobId: job2.id,
        quoteNumber: 'Q24-002',
        status: 'accepted',
        subtotal: 3500.00,
        tax: 280.00,
        total: 3780.00,
        lineItemsJson: [
          { description: 'Kitchen Remodel', quantity: 1, unitPrice: 3500.00, total: 3500.00 },
        ],
        sentAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        acceptedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    });

    console.log(`   ✅ Created ${await prisma.quote.count()} quotes`);

    // Create sample invoice
    console.log('📝 Creating sample invoices...');
    await prisma.invoice.create({
      data: {
        jobId: job3.id,
        invoiceNumber: 'INV24-003',
        status: 'sent',
        subtotal: 4500.00,
        tax: 360.00,
        total: 4860.00,
        lineItemsJson: [
          { description: 'Installation Services', quantity: 1, unitPrice: 4500.00, total: 4500.00 },
        ],
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        issuedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    });

    console.log(`   ✅ Created ${await prisma.invoice.count()} invoices`);

    console.log('\n✅ Database seed completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   Customers: ${await prisma.customer.count()}`);
    console.log(`   Billing Profiles: ${await prisma.billingProfile.count()}`);
    console.log(`   Parts: ${await prisma.part.count()}`);
    console.log(`   Suppliers: ${await prisma.supplier.count()}`);
    console.log(`   Jobs: ${await prisma.job.count()}`);
    console.log(`   Quotes: ${await prisma.quote.count()}`);
    console.log(`   Invoices: ${await prisma.invoice.count()}\n`);

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

