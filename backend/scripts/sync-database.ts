/**
 * Sync Database Schema
 * 
 * This script syncs the Prisma schema with the database.
 * It can be run on the server to update the database schema.
 */

import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { logger } from '../src/utils/logger';

const log = logger.withContext('SyncDatabase');

async function syncDatabase() {
  try {
    log.info('Starting database schema sync...');

    // Step 1: Generate Prisma Client
    log.info('Generating Prisma Client...');
    execSync('npx prisma generate', { stdio: 'inherit' });

    // Step 2: Check migration status
    log.info('Checking migration status...');
    try {
      execSync('npx prisma migrate status', { stdio: 'inherit' });
    } catch (error) {
      log.warn('Migration status check failed, continuing with db push...');
    }

    // Step 3: Push schema to database
    log.info('Pushing schema to database...');
    execSync('npx prisma db push --accept-data-loss', { stdio: 'inherit' });

    // Step 4: Validate schema
    log.info('Validating schema...');
    execSync('npx prisma validate', { stdio: 'inherit' });

    log.info('✅ Database schema synced successfully!');

    // Step 5: Test connection
    log.info('Testing database connection...');
    const prisma = new PrismaClient();
    await prisma.$connect();
    log.info('✅ Database connection successful!');
    await prisma.$disconnect();

  } catch (error) {
    log.error('Failed to sync database', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  syncDatabase()
    .then(() => {
      log.info('✨ Done!');
      process.exit(0);
    })
    .catch((error) => {
      log.error('Fatal error', error);
      process.exit(1);
    });
}

export { syncDatabase };


