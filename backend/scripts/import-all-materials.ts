/**
 * Import All Materials Script
 * 
 * Imports materials from CSV and JSON files into the database.
 * Tries direct database connection first, falls back to API if needed.
 * 
 * Usage:
 *   # Direct database import (requires DATABASE_URL)
 *   ts-node scripts/import-all-materials.ts
 * 
 *   # Via API (requires API key)
 *   ts-node scripts/import-all-materials.ts --api --api-key YOUR_KEY --base-url http://localhost:4000/api/v1
 */

import * as fs from 'fs';
import * as path from 'path';

async function main() {
  const args = process.argv.slice(2);
  const useAPI = args.includes('--api');
  
  if (useAPI) {
    // Use API import
    const apiKeyIndex = args.indexOf('--api-key');
    const apiKey = apiKeyIndex >= 0 && args[apiKeyIndex + 1] 
      ? args[apiKeyIndex + 1] 
      : process.env.ADMIN_API_KEY || '';

    const baseUrlIndex = args.indexOf('--base-url');
    const apiBaseUrl = baseUrlIndex >= 0 && args[baseUrlIndex + 1]
      ? args[baseUrlIndex + 1]
      : process.env.API_BASE_URL || 'http://localhost:4000/api/v1';

    if (!apiKey) {
      console.error('❌ API key required for API import mode');
      console.error('   Set ADMIN_API_KEY env var or use --api-key flag');
      process.exit(1);
    }

    console.log('Using API import mode...');
    // Import the API script and run it
    const { execSync } = require('child_process');
    execSync(`npx ts-node scripts/import-materials-via-api.ts --api-key "${apiKey}" --base-url "${apiBaseUrl}"`, {
      stdio: 'inherit',
      cwd: __dirname + '/..',
    });
  } else {
    // Try direct database import
    console.log('Attempting direct database import...');
    
    if (!process.env.DATABASE_URL) {
      console.error('❌ DATABASE_URL not set. Cannot use direct database import.');
      console.error('\nOptions:');
      console.error('1. Set DATABASE_URL environment variable and try again');
      console.error('2. Use API import mode:');
      console.error('   ts-node scripts/import-all-materials.ts --api --api-key YOUR_KEY');
      console.error('3. Run imports inside Docker container:');
      console.error('   docker-compose exec backend npx ts-node scripts/import-materials.ts');
      process.exit(1);
    }

    try {
      // Import CSV materials
      const csvJsonPath = path.join(__dirname, '../../service-dep-docs/material_list_from_csv.json');
      if (fs.existsSync(csvJsonPath)) {
        console.log('\nImporting CSV materials...');
        const { importMaterials } = require('./import-materials');
        const csvStats = await importMaterials(csvJsonPath, false);
        console.log(`CSV: ${csvStats.created} created, ${csvStats.skipped} skipped, ${csvStats.errors} errors`);
      }

      // Import petroleum materials
      const petroleumPath = path.join(__dirname, '../../service-dep-docs/petroleum_materials_parsed.json');
      if (fs.existsSync(petroleumPath)) {
        console.log('\nImporting petroleum materials...');
        const { importPetroleumMaterials } = require('./import-petroleum-materials');
        const petroStats = await importPetroleumMaterials(petroleumPath, false);
        console.log(`Petroleum: ${petroStats.partsCreated} parts created, ${petroStats.supplierPartsCreated} supplier parts created`);
      }

      // Import existing JSON materials
      const jsonPath = path.join(__dirname, '../../service-dep-docs/material_list_parsed.json');
      if (fs.existsSync(jsonPath)) {
        console.log('\nImporting JSON materials...');
        const { importMaterials } = require('./import-materials');
        const jsonStats = await importMaterials(jsonPath, false);
        console.log(`JSON: ${jsonStats.created} created, ${jsonStats.skipped} skipped, ${jsonStats.errors} errors`);
      }

      console.log('\n✅ All imports complete!');
    } catch (error: any) {
      console.error('❌ Database import failed:', error.message);
      console.error('\nTry using API import mode instead:');
      console.error('   ts-node scripts/import-all-materials.ts --api --api-key YOUR_KEY');
      process.exit(1);
    }
  }
}

if (require.main === module) {
  main().catch(console.error);
}

