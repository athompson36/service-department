/**
 * Apply Database Validations Script
 * Applies database-level validation constraints to the database
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile } from 'fs/promises';
import path from 'path';
import prisma from '../src/lib/prisma';
import { logger } from '../src/utils/logger';

const execAsync = promisify(exec);
const log = logger.withContext('ApplyDatabaseValidations');

async function applyValidations() {
  try {
    log.info('Starting database validation constraints application...');

    // Read the SQL migration file
    const sqlPath = path.join(__dirname, '../prisma/migrations/add_database_validations.sql');
    const sql = await readFile(sqlPath, 'utf-8');

    // Split SQL into individual statements
    const statements = sql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    log.info(`Found ${statements.length} constraint statements to apply`);

    let applied = 0;
    let skipped = 0;
    let errors = 0;

    for (const statement of statements) {
      try {
        // Execute each statement
        await prisma.$executeRawUnsafe(statement);
        applied++;
        log.debug(`Applied constraint: ${statement.substring(0, 50)}...`);
      } catch (error: any) {
        // Check if constraint already exists
        if (error.message?.includes('already exists') || error.code === '42710') {
          skipped++;
          log.debug(`Constraint already exists, skipping: ${statement.substring(0, 50)}...`);
        } else {
          errors++;
          log.error(`Error applying constraint: ${error.message}`);
          log.error(`Statement: ${statement.substring(0, 100)}...`);
        }
      }
    }

    log.info('Database validation constraints application complete!');
    log.info(`  Applied: ${applied}`);
    log.info(`  Skipped (already exists): ${skipped}`);
    log.info(`  Errors: ${errors}`);

    if (errors > 0) {
      process.exit(1);
    }
  } catch (error) {
    log.error('Error applying database validations', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  applyValidations();
}

export default applyValidations;

