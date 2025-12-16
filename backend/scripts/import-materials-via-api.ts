/**
 * Import Materials via API
 * 
 * This script imports materials by calling the API endpoints.
 * This works regardless of database connection setup.
 * 
 * Usage:
 *   ts-node scripts/import-materials-via-api.ts [--api-key KEY] [--base-url URL]
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

interface MaterialData {
  itemNumber?: string;
  name: string;
  description: string;
  category: string;
  defaultUnit: string;
  metadata?: Record<string, any>;
  partNumber?: string;
}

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
  created: number;
  skipped: number;
  errors: number;
  errorsList: Array<{ item: string; error: string }>;
}

async function importMaterialsViaAPI(
  materials: MaterialData[],
  apiBaseUrl: string,
  apiKey: string
): Promise<ImportStats> {
  const stats: ImportStats = {
    total: materials.length,
    created: 0,
    skipped: 0,
    errors: 0,
    errorsList: [],
  };

  const apiClient = axios.create({
    baseURL: apiBaseUrl,
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
  });

  console.log(`\nImporting ${materials.length} materials via API...\n`);

  for (const material of materials) {
    try {
      // Check if part exists
      let existing = null;
      if (material.partNumber || material.itemNumber) {
        try {
          const partNumber = material.partNumber || material.itemNumber;
          const response = await apiClient.get(`/parts`, {
            params: { search: partNumber },
          });
          existing = response.data.data?.find((p: any) => 
            p.partNumber === partNumber || p.name === material.name
          );
        } catch (err) {
          // Ignore search errors
        }
      }

      if (existing) {
        console.log(`⏭️  Skipped: ${material.partNumber || material.itemNumber} - ${material.name} (already exists)`);
        stats.skipped++;
        continue;
      }

      // Create the part
      const partData: any = {
        name: material.name,
        partNumber: material.partNumber || material.itemNumber || null,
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
      console.log(`✅ Created: ${material.partNumber || material.itemNumber} - ${material.name}`);
      stats.created++;
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || error.message;
      console.error(`❌ Error importing ${material.name}: ${errorMsg}`);
      stats.errors++;
      stats.errorsList.push({
        item: material.partNumber || material.itemNumber || material.name,
        error: errorMsg,
      });
    }
  }

  return stats;
}

async function importPetroleumMaterialsViaAPI(
  materials: PetroleumMaterialData[],
  apiBaseUrl: string,
  apiKey: string
): Promise<ImportStats> {
  const stats: ImportStats = {
    total: materials.length,
    created: 0,
    skipped: 0,
    errors: 0,
    errorsList: [],
  };

  const apiClient = axios.create({
    baseURL: apiBaseUrl,
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
  });

  console.log(`\nImporting ${materials.length} petroleum materials via API...\n`);

  // Get unique suppliers
  const uniqueSuppliers = new Set(materials.map(m => m.supplier));
  const supplierMap = new Map<string, string>();

  // Create or get suppliers
  for (const supplierName of uniqueSuppliers) {
    try {
      // Check if supplier exists
      const suppliersResponse = await apiClient.get('/suppliers');
      let supplier = suppliersResponse.data.data?.find((s: any) => s.name === supplierName);

      if (!supplier) {
        // Create supplier
        const createResponse = await apiClient.post('/suppliers', {
          name: supplierName,
        });
        supplier = createResponse.data.data;
        console.log(`✅ Created supplier: ${supplierName}`);
      } else {
        console.log(`⏭️  Supplier exists: ${supplierName}`);
      }

      if (supplier) {
        supplierMap.set(supplierName, supplier.id);
      }
    } catch (error: any) {
      console.error(`❌ Error with supplier ${supplierName}: ${error.message}`);
    }
  }

  console.log('');

  // Import parts and supplier parts
  for (const material of materials) {
    try {
      const supplierId = supplierMap.get(material.supplier);
      if (!supplierId) {
        throw new Error(`Supplier ${material.supplier} not found`);
      }

      // Check if part exists
      let part = null;
      try {
        const partsResponse = await apiClient.get('/parts', {
          params: { search: material.manufacturerPartNumber || material.name },
        });
        part = partsResponse.data.data?.find((p: any) => 
          p.partNumber === material.manufacturerPartNumber || p.name === material.name
        );
      } catch (err) {
        // Ignore search errors
      }

      let partId: string | null = null;

      if (part) {
        console.log(`⏭️  Part exists: ${material.name}`);
        partId = part.id;
      } else {
        // Create part
        const partResponse = await apiClient.post('/parts', {
          name: material.name,
          partNumber: material.manufacturerPartNumber || null,
          description: material.description,
          category: material.category,
          defaultUnit: material.defaultUnit,
          isCommon: false,
          isTruckStock: false,
          metadataJson: material.metadata,
        });
        part = partResponse.data.data;
        partId = part.id;
        console.log(`✅ Created part: ${material.name}`);
        stats.created++;
      }

      // Create supplier part relationship
      if (partId) {
        try {
          await apiClient.post('/supplier-parts', {
            partId,
            supplierId,
            supplierSku: material.supplierItemNumber,
            supplierDescription: material.description,
            lastCost: material.pricePerUnit,
            isActive: true,
          });
          console.log(`   ✅ Created SupplierPart: ${material.supplier} ${material.supplierItemNumber} @ $${material.pricePerUnit}`);
        } catch (error: any) {
          if (error.response?.status === 409) {
            console.log(`   ⏭️  SupplierPart exists: ${material.supplier} ${material.supplierItemNumber}`);
            stats.skipped++;
          } else {
            throw error;
          }
        }
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || error.message;
      console.error(`❌ Error importing ${material.name}: ${errorMsg}`);
      stats.errors++;
      stats.errorsList.push({
        item: `${material.supplier} ${material.supplierItemNumber} - ${material.name}`,
        error: errorMsg,
      });
    }
  }

  return stats;
}

async function main() {
  const args = process.argv.slice(2);
  const apiKeyIndex = args.indexOf('--api-key');
  const apiKey = apiKeyIndex >= 0 && args[apiKeyIndex + 1] 
    ? args[apiKeyIndex + 1] 
    : process.env.ADMIN_API_KEY || '';

  const baseUrlIndex = args.indexOf('--base-url');
  const apiBaseUrl = baseUrlIndex >= 0 && args[baseUrlIndex + 1]
    ? args[baseUrlIndex + 1]
    : process.env.API_BASE_URL || 'http://localhost:4000/api/v1';

  if (!apiKey) {
    console.error('❌ API key required. Set ADMIN_API_KEY env var or use --api-key flag');
    process.exit(1);
  }

  console.log(`Using API: ${apiBaseUrl}`);
  console.log(`API Key: ${apiKey.substring(0, 10)}...\n`);

  try {
    // Import CSV materials
    const csvJsonPath = path.join(__dirname, '../../service-dep-docs/material_list_from_csv.json');
    if (fs.existsSync(csvJsonPath)) {
      console.log('='.repeat(50));
      console.log('Importing CSV Materials');
      console.log('='.repeat(50));
      const csvMaterials = JSON.parse(fs.readFileSync(csvJsonPath, 'utf-8'));
      const csvStats = await importMaterialsViaAPI(csvMaterials, apiBaseUrl, apiKey);
      
      console.log('\n' + '='.repeat(50));
      console.log('CSV Import Summary');
      console.log('='.repeat(50));
      console.log(`Total: ${csvStats.total}`);
      console.log(`Created: ${csvStats.created}`);
      console.log(`Skipped: ${csvStats.skipped}`);
      console.log(`Errors: ${csvStats.errors}`);
      if (csvStats.errors > 0) {
        csvStats.errorsList.forEach(({ item, error }) => {
          console.log(`  - ${item}: ${error}`);
        });
      }
    }

    // Import petroleum materials
    const petroleumPath = path.join(__dirname, '../../service-dep-docs/petroleum_materials_parsed.json');
    if (fs.existsSync(petroleumPath)) {
      console.log('\n' + '='.repeat(50));
      console.log('Importing Petroleum Materials');
      console.log('='.repeat(50));
      const petroleumMaterials = JSON.parse(fs.readFileSync(petroleumPath, 'utf-8'));
      const petroStats = await importPetroleumMaterialsViaAPI(petroleumMaterials, apiBaseUrl, apiKey);
      
      console.log('\n' + '='.repeat(50));
      console.log('Petroleum Import Summary');
      console.log('='.repeat(50));
      console.log(`Total: ${petroStats.total}`);
      console.log(`Created: ${petroStats.created}`);
      console.log(`Skipped: ${petroStats.skipped}`);
      console.log(`Errors: ${petroStats.errors}`);
      if (petroStats.errors > 0) {
        petroStats.errorsList.forEach(({ item, error }) => {
          console.log(`  - ${item}: ${error}`);
        });
      }
    }

    // Import existing JSON materials if different from CSV
    const jsonPath = path.join(__dirname, '../../service-dep-docs/material_list_parsed.json');
    if (fs.existsSync(jsonPath)) {
      console.log('\n' + '='.repeat(50));
      console.log('Importing JSON Materials');
      console.log('='.repeat(50));
      const jsonMaterials = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      const jsonStats = await importMaterialsViaAPI(jsonMaterials, apiBaseUrl, apiKey);
      
      console.log('\n' + '='.repeat(50));
      console.log('JSON Import Summary');
      console.log('='.repeat(50));
      console.log(`Total: ${jsonStats.total}`);
      console.log(`Created: ${jsonStats.created}`);
      console.log(`Skipped: ${jsonStats.skipped}`);
      console.log(`Errors: ${jsonStats.errors}`);
      if (jsonStats.errors > 0) {
        jsonStats.errorsList.forEach(({ item, error }) => {
          console.log(`  - ${item}: ${error}`);
        });
      }
    }

    console.log('\n✅ Import complete!\n');
  } catch (error: any) {
    console.error('Fatal error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

