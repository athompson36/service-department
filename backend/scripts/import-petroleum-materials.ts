/**
 * Petroleum Materials Import Script
 * 
 * Imports petroleum/jet fuel storage materials from petroleum_materials_parsed.json
 * This script creates Supplier records, Part records, and SupplierPart relationships.
 * 
 * Usage:
 *   ts-node scripts/import-petroleum-materials.ts [--dry-run] [--file path/to/file.json]
 */

import * as fs from 'fs';
import * as path from 'path';
import prisma from '../src/lib/prisma';

interface PetroleumMaterialData {
  supplier: string;
  supplierItemNumber: string;
  manufacturerPartNumber: string;
  name: string;
  description: string;
  category: string;
  defaultUnit: string;
  pricePerUnit: number;
  metadata: Record<string, any>;
}

interface ImportStats {
  total: number;
  suppliersCreated: number;
  partsCreated: number;
  partsSkipped: number;
  supplierPartsCreated: number;
  supplierPartsSkipped: number;
  errors: number;
  errorsList: Array<{ item: string; error: string }>;
}

async function importPetroleumMaterials(
  filePath: string,
  dryRun: boolean = false
): Promise<ImportStats> {
  const stats: ImportStats = {
    total: 0,
    suppliersCreated: 0,
    partsCreated: 0,
    partsSkipped: 0,
    supplierPartsCreated: 0,
    supplierPartsSkipped: 0,
    errors: 0,
    errorsList: [],
  };

  console.log(`\n${dryRun ? '[DRY RUN] ' : ''}Starting petroleum materials import...`);
  console.log(`Reading from: ${filePath}\n`);

  // Read and parse JSON file
  let materials: PetroleumMaterialData[];
  try {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    materials = JSON.parse(fileContent);
  } catch (error) {
    console.error(`Error reading file: ${error}`);
    process.exit(1);
  }

  stats.total = materials.length;
  console.log(`Found ${materials.length} materials to import\n`);

  // Get unique suppliers
  const uniqueSuppliers = new Set(materials.map(m => m.supplier));
  console.log(`Found ${uniqueSuppliers.size} unique suppliers: ${Array.from(uniqueSuppliers).join(', ')}\n`);

  // Step 1: Create or get suppliers
  const supplierMap = new Map<string, string>(); // supplier name -> supplier id

  for (const supplierName of uniqueSuppliers) {
    try {
      let supplier = await prisma.supplier.findFirst({
        where: { name: supplierName },
      });

      if (!supplier) {
        if (!dryRun) {
          supplier = await prisma.supplier.create({
            data: {
              name: supplierName,
            },
          });
        }
        console.log(`✅ ${dryRun ? '[DRY RUN] ' : ''}Created supplier: ${supplierName}`);
        stats.suppliersCreated++;
      } else {
        console.log(`⏭️  Supplier exists: ${supplierName}`);
      }

      if (supplier) {
        supplierMap.set(supplierName, supplier.id);
      } else if (!dryRun) {
        throw new Error(`Failed to create/get supplier: ${supplierName}`);
      }
    } catch (error: any) {
      console.error(`❌ Error with supplier ${supplierName}: ${error.message}`);
      stats.errors++;
      stats.errorsList.push({
        item: `Supplier: ${supplierName}`,
        error: error.message,
      });
    }
  }

  console.log('');

  // Step 2: Process each material
  for (const material of materials) {
    try {
      const supplierId = supplierMap.get(material.supplier);
      if (!supplierId && !dryRun) {
        throw new Error(`Supplier ${material.supplier} not found`);
      }

      // Check if part already exists by manufacturer part number or name
      let part = null;
      if (material.manufacturerPartNumber) {
        part = await prisma.part.findFirst({
          where: {
            OR: [
              { partNumber: material.manufacturerPartNumber },
              { name: material.name },
            ],
          },
        });
      } else {
        part = await prisma.part.findFirst({
          where: { name: material.name },
        });
      }

      let partId: string | null = null;

      if (part) {
        console.log(`⏭️  Part exists: ${material.name} (${material.manufacturerPartNumber || 'no Mfg#')`);
        stats.partsSkipped++;
        partId = part.id;
      } else {
        if (!dryRun) {
          part = await prisma.part.create({
            data: {
              name: material.name,
              partNumber: material.manufacturerPartNumber || null,
              description: material.description,
              category: material.category,
              defaultUnit: material.defaultUnit,
              isCommon: false,
              isTruckStock: false,
              metadataJson: {
                ...material.metadata,
                importedAt: new Date().toISOString(),
              },
              importSource: 'Master Petroleum Materials.xlsx',
              importedAt: new Date(),
            },
          });
        }
        console.log(`✅ ${dryRun ? '[DRY RUN] ' : ''}Created part: ${material.name}`);
        stats.partsCreated++;
        if (part) {
          partId = part.id;
        }
      }

      // Step 3: Create SupplierPart relationship
      if (partId && supplierId) {
        const existingSupplierPart = await prisma.supplierPart.findFirst({
          where: {
            partId,
            supplierId,
            supplierSku: material.supplierItemNumber,
          },
        });

        if (existingSupplierPart) {
          console.log(`   ⏭️  SupplierPart exists: ${material.supplier} ${material.supplierItemNumber}`);
          stats.supplierPartsSkipped++;
        } else {
          if (!dryRun) {
            await prisma.supplierPart.create({
              data: {
                partId,
                supplierId,
                supplierSku: material.supplierItemNumber,
                supplierDescription: material.description,
                lastCost: material.pricePerUnit,
                lastCostUpdatedAt: new Date(),
                isActive: true,
                importSource: 'Master Petroleum Materials.xlsx',
              },
            });
          }
          console.log(`   ✅ ${dryRun ? '[DRY RUN] ' : ''}Created SupplierPart: ${material.supplier} ${material.supplierItemNumber} @ $${material.pricePerUnit}`);
          stats.supplierPartsCreated++;
        }
      }
    } catch (error: any) {
      console.error(`❌ Error importing ${material.name}: ${error.message}`);
      stats.errors++;
      stats.errorsList.push({
        item: `${material.supplier} ${material.supplierItemNumber} - ${material.name}`,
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
      : path.join(__dirname, '../../service-dep-docs/petroleum_materials_parsed.json');

  if (dryRun) {
    console.log('⚠️  DRY RUN MODE - No changes will be made to the database\n');
  }

  try {
    const stats = await importPetroleumMaterials(filePath, dryRun);

    console.log('\n' + '='.repeat(50));
    console.log('Import Summary');
    console.log('='.repeat(50));
    console.log(`Total materials:        ${stats.total}`);
    console.log(`Suppliers created:      ${stats.suppliersCreated}`);
    console.log(`Parts created:          ${stats.partsCreated}`);
    console.log(`Parts skipped:          ${stats.partsSkipped}`);
    console.log(`SupplierParts created:  ${stats.supplierPartsCreated}`);
    console.log(`SupplierParts skipped:  ${stats.supplierPartsSkipped}`);
    console.log(`Errors:                 ${stats.errors}`);

    if (stats.errors > 0) {
      console.log('\nErrors:');
      stats.errorsList.forEach(({ item, error }) => {
        console.log(`  - ${item}: ${error}`);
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

export { importPetroleumMaterials };

