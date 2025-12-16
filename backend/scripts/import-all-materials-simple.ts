/**
 * Simple Material Import Script
 * Imports all materials from CSV and JSON files
 * 
 * This script will:
 * 1. Convert CSV to JSON format
 * 2. Import materials from CSV
 * 3. Import materials from existing JSON
 * 4. Import petroleum materials
 * 
 * Usage:
 *   # With API (recommended if backend is running)
 *   ADMIN_API_KEY=your_key ts-node scripts/import-all-materials-simple.ts --api
 * 
 *   # Direct database (requires DATABASE_URL)
 *   DATABASE_URL=postgresql://... ts-node scripts/import-all-materials-simple.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000/api/v1';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';

async function importViaAPI(materials: any[], type: string) {
  if (!ADMIN_API_KEY) {
    throw new Error('ADMIN_API_KEY required for API import');
  }

  const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
      'Authorization': `Bearer ${ADMIN_API_KEY}`,
      'Content-Type': 'application/json',
    },
    timeout: 30000,
  });

  let created = 0;
  let skipped = 0;
  let errors = 0;

  console.log(`\nImporting ${materials.length} ${type} materials via API...`);

  for (const material of materials) {
    try {
      // Check if exists
      const partNumber = material.partNumber || material.itemNumber || material.manufacturerPartNumber;
      let existing = null;

      if (partNumber) {
        try {
          const searchResponse = await apiClient.get('/parts', {
            params: { search: partNumber },
          });
          existing = searchResponse.data.data?.find((p: any) => 
            p.partNumber === partNumber || p.name === material.name
          );
        } catch (err) {
          // Ignore search errors
        }
      }

      if (existing) {
        skipped++;
        continue;
      }

      // Create part
      const partData: any = {
        name: material.name,
        partNumber: partNumber || null,
        description: material.description || material.name,
        category: material.category || 'Uncategorized',
        defaultUnit: material.defaultUnit || 'each',
        isCommon: false,
        isTruckStock: false,
      };

      if (material.metadata) {
        partData.metadataJson = material.metadata;
      }

      await apiClient.post('/parts', partData);
      created++;
      if (created % 10 === 0) {
        process.stdout.write('.');
      }
    } catch (error: any) {
      errors++;
      if (errors <= 5) {
        console.error(`\nError: ${material.name}: ${error.response?.data?.error?.message || error.message}`);
      }
    }
  }

  return { created, skipped, errors };
}

async function main() {
  const useAPI = process.argv.includes('--api');

  if (useAPI && !ADMIN_API_KEY) {
    console.error('❌ ADMIN_API_KEY required for API import mode');
    console.error('   Set it as environment variable: ADMIN_API_KEY=your_key');
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('Material Import Script');
  console.log('='.repeat(60));

  const results: any[] = [];

  // 1. Import CSV materials
  const csvJsonPath = path.join(__dirname, '../../service-dep-docs/material_list_from_csv.json');
  if (fs.existsSync(csvJsonPath)) {
    console.log('\n📄 Processing CSV materials...');
    const csvMaterials = JSON.parse(fs.readFileSync(csvJsonPath, 'utf-8'));
    
    if (useAPI) {
      const stats = await importViaAPI(csvMaterials, 'CSV');
      results.push({ source: 'CSV', ...stats });
      console.log(`\n✅ CSV: ${stats.created} created, ${stats.skipped} skipped, ${stats.errors} errors`);
    } else {
      console.log('⚠️  Direct database import not implemented. Use --api flag.');
    }
  }

  // 2. Import existing JSON materials
  const jsonPath = path.join(__dirname, '../../service-dep-docs/material_list_parsed.json');
  if (fs.existsSync(jsonPath)) {
    console.log('\n📄 Processing JSON materials...');
    const jsonMaterials = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    
    if (useAPI) {
      const stats = await importViaAPI(jsonMaterials, 'JSON');
      results.push({ source: 'JSON', ...stats });
      console.log(`\n✅ JSON: ${stats.created} created, ${stats.skipped} skipped, ${stats.errors} errors`);
    }
  }

  // 3. Import petroleum materials (needs special handling for suppliers)
  const petroleumPath = path.join(__dirname, '../../service-dep-docs/petroleum_materials_parsed.json');
  if (fs.existsSync(petroleumPath) && useAPI) {
    console.log('\n📄 Processing petroleum materials...');
    const petroleumMaterials = JSON.parse(fs.readFileSync(petroleumPath, 'utf-8'));
    
    // This needs supplier handling - simplified for now
    const partsOnly = petroleumMaterials.map((m: any) => ({
      name: m.name,
      partNumber: m.manufacturerPartNumber,
      description: m.description,
      category: m.category,
      defaultUnit: m.defaultUnit,
      metadata: m.metadata,
    }));
    
    const stats = await importViaAPI(partsOnly, 'Petroleum');
    results.push({ source: 'Petroleum', ...stats });
    console.log(`\n✅ Petroleum: ${stats.created} created, ${stats.skipped} skipped, ${stats.errors} errors`);
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('Import Summary');
  console.log('='.repeat(60));
  const totalCreated = results.reduce((sum, r) => sum + r.created, 0);
  const totalSkipped = results.reduce((sum, r) => sum + r.skipped, 0);
  const totalErrors = results.reduce((sum, r) => sum + r.errors, 0);
  
  console.log(`Total Created: ${totalCreated}`);
  console.log(`Total Skipped: ${totalSkipped}`);
  console.log(`Total Errors: ${totalErrors}`);
  console.log('\n✅ Import complete!\n');
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

