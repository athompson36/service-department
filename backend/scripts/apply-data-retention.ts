/**
 * Data Retention Policy Application Script
 * Applies data retention policies to clean up old data
 * 
 * Usage:
 *   npm run retention:apply          # Apply all policies
 *   npm run retention:apply -- --dry-run  # Dry run (no deletions)
 *   npm run retention:apply -- --entity=Invoice  # Apply specific entity
 */

import { dataRetentionService } from '../src/services/dataRetentionService';
import logger from '../src/services/logger';

const log = logger.withContext('DataRetentionScript');

interface ScriptOptions {
  dryRun: boolean;
  entity?: string;
  verbose: boolean;
}

function parseArgs(): ScriptOptions {
  const args = process.argv.slice(2);
  
  return {
    dryRun: args.includes('--dry-run') || args.includes('-d'),
    entity: args.find(arg => arg.startsWith('--entity='))?.split('=')[1],
    verbose: args.includes('--verbose') || args.includes('-v'),
  };
}

async function main() {
  const options = parseArgs();

  log.info('Starting data retention policy application', options);

  if (options.dryRun) {
    log.warn('DRY RUN MODE - No data will be deleted');
  }

  try {
    if (options.entity) {
      // Apply policy for specific entity
      log.info(`Applying retention policy for ${options.entity}`);
      const result = await dataRetentionService.applyPolicy(options.entity, options.dryRun);
      
      console.log('\n📊 Results:');
      console.log(`  Entity: ${options.entity}`);
      console.log(`  Deleted: ${result.deleted}`);
      console.log(`  Archived: ${result.archived}`);
      console.log(`  Errors: ${result.errors}`);
    } else {
      // Apply all policies
      log.info('Applying all retention policies');
      const results = await dataRetentionService.applyAllPolicies(options.dryRun);
      
      console.log('\n📊 Results Summary:');
      console.log('='.repeat(60));
      
      let totalDeleted = 0;
      let totalArchived = 0;
      let totalErrors = 0;
      
      for (const [entity, result] of Object.entries(results)) {
        console.log(`\n${entity}:`);
        console.log(`  Deleted: ${result.deleted}`);
        console.log(`  Archived: ${result.archived}`);
        console.log(`  Errors: ${result.errors}`);
        
        totalDeleted += result.deleted;
        totalArchived += result.archived;
        totalErrors += result.errors;
      }
      
      console.log('\n' + '='.repeat(60));
      console.log(`Total Deleted: ${totalDeleted}`);
      console.log(`Total Archived: ${totalArchived}`);
      console.log(`Total Errors: ${totalErrors}`);
    }

    // Show policy summary
    if (options.verbose) {
      console.log('\n📋 Retention Policies:');
      const summary = dataRetentionService.getPolicySummary();
      summary.forEach(policy => {
        console.log(`  ${policy.entity}: ${policy.retentionYears} years (${policy.retentionDays} days)`);
        console.log(`    ${policy.description}`);
      });
    }

    log.info('Data retention policy application completed');
  } catch (error) {
    log.error('Error applying data retention policies', error);
    console.error('Error:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { main };

