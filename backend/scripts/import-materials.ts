/**
 * Material List Import Script
 * 
 * Imports material data from material_list_parsed.json into the database.
 * 
 * Usage:
 *   ts-node scripts/import-materials.ts [--dry-run] [--file path/to/file.json]
 */

import * as fs from 'fs';
import * as path from 'path';
import prisma from '../src/lib/prisma';

interface MaterialImportData {
  itemNumber: string;
  name: string;
  description: string;
  category: string;
  defaultUnit: string;
  metadata: Record<string, any>;
}

interface ImportStats {
  total: number;
  created: number;
  skipped: number;
  errors: number;
  errorsList: Array<{ itemNumber: string; error: string }>;
}

async function importMaterials(
  filePath: string,
  dryRun: boolean = false
): Promise<ImportStats> {
  const stats: ImportStats = {
    total: 0,
    created: 0,
    skipped: 0,
    errors: 0,
    errorsList: [],
  };

  console.log(`\n${dryRun ? '[DRY RUN] ' : ''}Starting material import...`);
  console.log(`Reading from: ${filePath}\n`);

  // Read and parse JSON file
  let materials: MaterialImportData[];
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    materials = JSON.parse(fileContent);
  } catch (error) {
    console.error(`Error reading file: ${error}`);
    process.exit(1);
  }

  stats.total = materials.length;
  console.log(`Found ${materials.length} materials to import\n`);

  // Process each material
  for (const material of materials) {
    try {
      // Check if part already exists by part_number
      const existing = await prisma.part.findFirst({
        where: {
          partNumber: material.itemNumber,
        },
      });

      if (existing) {
        console.log(`⏭️  Skipped: ${material.itemNumber} - ${material.name} (already exists)`);
        stats.skipped++;
        continue;
      }

      if (!dryRun) {
        // Create the part
        await prisma.part.create({
          data: {
            partNumber: material.itemNumber,
            name: material.name,
            description: material.description,
            category: material.category,
            defaultUnit: material.defaultUnit,
            isCommon: false, // Can be updated later based on usage
            isTruckStock: false, // Can be updated later
            metadataJson: {
              ...material.metadata,
              importedAt: new Date().toISOString(),
            },
            importSource: 'material_list_database.pdf',
            importedAt: new Date(),
          },
        });
      }

      console.log(`✅ ${dryRun ? '[DRY RUN] ' : ''}Created: ${material.itemNumber} - ${material.name}`);
      stats.created++;
    } catch (error: any) {
      console.error(`❌ Error importing ${material.itemNumber}: ${error.message}`);
      stats.errors++;
      stats.errorsList.push({
        itemNumber: material.itemNumber,
        error: error.message,
      });
    }
  }

  return stats;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const fileIndex = args.indexOf('--file');
  const filePath =
    fileIndex >= 0 && args[fileIndex + 1]
      ? args[fileIndex + 1]
      : path.join(__dirname, '../../service-dep-docs/material_list_parsed.json');

  if (dryRun) {
    console.log('⚠️  DRY RUN MODE - No changes will be made to the database\n');
  }

  try {
    const stats = await importMaterials(filePath, dryRun);

    console.log('\n' + '='.repeat(50));
    console.log('Import Summary');
    console.log('='.repeat(50));
    console.log(`Total materials:     ${stats.total}`);
    console.log(`Created:            ${stats.created}`);
    console.log(`Skipped (existing):  ${stats.skipped}`);
    console.log(`Errors:             ${stats.errors}`);

    if (stats.errors > 0) {
      console.log('\nErrors:');
      stats.errorsList.forEach(({ itemNumber, error }) => {
        console.log(`  - ${itemNumber}: ${error}`);
      });
    }

    console.log('\n');
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { importMaterials };

