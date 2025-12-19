/**
 * Data Migration Tool
 * Generic tool for migrating data between environments or formats
 */

import prisma from '../backend/src/lib/prisma';
import { logger } from '../backend/src/utils/logger';
import fs from 'fs';
import path from 'path';

const log = logger.withContext('DataMigration');

export interface MigrationConfig {
  source?: {
    type: 'database' | 'file';
    connectionString?: string;
    filePath?: string;
  };
  target: {
    type: 'database';
    connectionString: string;
  };
  mappings: Array<{
    sourceTable: string;
    targetTable: string;
    fieldMappings: Record<string, string>;
    transform?: (data: any) => any;
  }>;
  batchSize?: number;
  dryRun?: boolean;
}

/**
 * Migrate data based on configuration
 */
export async function migrateData(config: MigrationConfig): Promise<{
  success: boolean;
  recordsProcessed: number;
  recordsSkipped: number;
  errors: Array<{ record: any; error: string }>;
}> {
  const {
    source,
    target,
    mappings,
    batchSize = 100,
    dryRun = false,
  } = config;

  log.info('Starting data migration', { dryRun, mappings: mappings.length });

  let recordsProcessed = 0;
  let recordsSkipped = 0;
  const errors: Array<{ record: any; error: string }> = [];

  try {
    // Load source data
    const sourceData = await loadSourceData(source);

    // Process each mapping
    for (const mapping of mappings) {
      log.info(`Processing mapping: ${mapping.sourceTable} -> ${mapping.targetTable}`);

      const sourceRecords = sourceData[mapping.sourceTable] || [];
      
      // Process in batches
      for (let i = 0; i < sourceRecords.length; i += batchSize) {
        const batch = sourceRecords.slice(i, i + batchSize);
        
        for (const record of batch) {
          try {
            // Transform record
            const transformed = mapping.transform
              ? mapping.transform(record)
              : transformRecord(record, mapping.fieldMappings);

            if (!dryRun) {
              // Insert into target
              await insertRecord(target.connectionString, mapping.targetTable, transformed);
            }

            recordsProcessed++;
          } catch (error: any) {
            recordsSkipped++;
            errors.push({
              record,
              error: error.message || 'Unknown error',
            });
            log.warn('Failed to migrate record', { error: error.message, record });
          }
        }

        log.debug(`Processed batch ${Math.floor(i / batchSize) + 1}`, {
          processed: recordsProcessed,
          skipped: recordsSkipped,
        });
      }
    }

    log.info('Migration complete', {
      processed: recordsProcessed,
      skipped: recordsSkipped,
      errors: errors.length,
    });

    return {
      success: errors.length === 0,
      recordsProcessed,
      recordsSkipped,
      errors,
    };
  } catch (error: any) {
    log.error('Migration failed', { error: error.message });
    throw error;
  }
}

/**
 * Load source data
 */
async function loadSourceData(
  source?: MigrationConfig['source']
): Promise<Record<string, any[]>> {
  if (!source) {
    // Use current database as source
    return await loadFromDatabase();
  }

  if (source.type === 'file') {
    return await loadFromFile(source.filePath!);
  }

  if (source.type === 'database') {
    return await loadFromDatabase(source.connectionString);
  }

  throw new Error('Invalid source configuration');
}

/**
 * Load data from database
 */
async function loadFromDatabase(connectionString?: string): Promise<Record<string, any[]>> {
  // Use Prisma client (or create new client for source)
  const client = connectionString ? prisma : prisma;

  // This is a simplified example - in practice, you'd query all tables
  const data: Record<string, any[]> = {
    customers: await client.customer.findMany(),
    jobs: await client.job.findMany(),
    quotes: await client.quote.findMany(),
    invoices: await client.invoice.findMany(),
  };

  return data;
}

/**
 * Load data from file (JSON, CSV, etc.)
 */
async function loadFromFile(filePath: string): Promise<Record<string, any[]>> {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.json') {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  }

  if (ext === '.csv') {
    // CSV parsing would go here
    throw new Error('CSV import not yet implemented');
  }

  throw new Error(`Unsupported file format: ${ext}`);
}

/**
 * Transform record based on field mappings
 */
function transformRecord(
  record: any,
  fieldMappings: Record<string, string>
): any {
  const transformed: any = {};

  for (const [sourceField, targetField] of Object.entries(fieldMappings)) {
    if (record[sourceField] !== undefined) {
      transformed[targetField] = record[sourceField];
    }
  }

  return transformed;
}

/**
 * Insert record into target database
 */
async function insertRecord(
  connectionString: string,
  table: string,
  data: any
): Promise<void> {
  // Use Prisma client to insert
  // This is simplified - in practice, you'd use the appropriate model
  const model = (prisma as any)[table];
  if (!model) {
    throw new Error(`Table ${table} not found in Prisma schema`);
  }

  await model.create({ data });
}

/**
 * Export data to file
 */
export async function exportData(
  tables: string[],
  outputPath: string,
  format: 'json' | 'csv' = 'json'
): Promise<void> {
  log.info('Exporting data', { tables, format });

  const data: Record<string, any[]> = {};

  for (const table of tables) {
    const model = (prisma as any)[table];
    if (model) {
      data[table] = await model.findMany();
    }
  }

  if (format === 'json') {
    fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));
  } else if (format === 'csv') {
    // CSV export would go here
    throw new Error('CSV export not yet implemented');
  }

  log.info('Export complete', { outputPath });
}

