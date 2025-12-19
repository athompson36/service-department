#!/usr/bin/env node
/**
 * Automated Workflows Cron Job
 * Run this script periodically (e.g., daily) to execute automated workflows
 * 
 * Usage:
 *   node scripts/run-workflows.js
 * 
 * Or add to crontab:
 *   0 9 * * * cd /path/to/service-departmen && node scripts/run-workflows.js
 */

require('dotenv').config();
const { runAutomatedWorkflows } = require('../backend/src/services/workflowService');
const { logger } = require('../backend/src/utils/logger');

const workflowLogger = logger.withContext('WorkflowCron');

async function main() {
  try {
    workflowLogger.info('Starting automated workflows cron job');
    
    await runAutomatedWorkflows();
    
    workflowLogger.info('Automated workflows cron job completed successfully');
    process.exit(0);
  } catch (error) {
    workflowLogger.error('Error in automated workflows cron job', error);
    process.exit(1);
  }
}

main();

