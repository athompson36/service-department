/**
 * Parts Import from Suppliers Service
 * Handles importing parts from supplier APIs, CSV files, and other sources
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

let csvParse: any = null;
let ExcelJS: any = null;

try {
  csvParse = require('csv-parse/sync').parse;
} catch (error) {
  console.warn('[PartsImportService] csv-parse not installed. CSV import features will be unavailable.');
}

try {
  ExcelJS = require('exceljs');
} catch (error) {
  console.warn('[PartsImportService] exceljs not installed. Excel import features will be unavailable.');
}

const importLogger = logger.withContext('PartsImportService');

export interface ImportResult {
  success: boolean;
  imported: number;
  updated: number;
  errors: Array<{ row: number; error: string }>;
  warnings: Array<{ row: number; warning: string }>;
}

export interface SupplierPartImport {
  partNumber: string;
  name: string;
  description?: string;
  category: string;
  supplierSku?: string;
  supplierPrice?: number;
  unit?: string;
  isCommon?: boolean;
  isTruckStock?: boolean;
}

/**
 * Import parts from CSV file
 */
export async function importPartsFromCSV(
  csvContent: string | Buffer,
  supplierId?: string,
  options?: {
    skipHeader?: boolean;
    delimiter?: string;
  }
): Promise<ImportResult> {
  importLogger.debug('Importing parts from CSV', { supplierId, hasOptions: !!options });

  const result: ImportResult = {
    success: true,
    imported: 0,
    updated: 0,
    errors: [],
    warnings: [],
  };

  try {
    const records = csvParse(csvContent, {
      columns: !options?.skipHeader,
      skip_empty_lines: true,
      delimiter: options?.delimiter || ',',
      trim: true,
    });

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rowNum = i + (options?.skipHeader ? 2 : 1); // Account for header row

      try {
        // Map CSV columns to part fields
        // Expected columns: partNumber, name, category, description, supplierSku, supplierPrice, unit, isCommon, isTruckStock
        const partData: SupplierPartImport = {
          partNumber: row.partNumber || row['Part Number'] || row['part_number'] || '',
          name: row.name || row.Name || row['Part Name'] || '',
          description: row.description || row.Description || '',
          category: row.category || row.Category || 'Uncategorized',
          supplierSku: row.supplierSku || row['Supplier SKU'] || row['supplier_sku'] || undefined,
          supplierPrice: row.supplierPrice || row['Supplier Price'] || row['supplier_price']
            ? parseFloat(row.supplierPrice || row['Supplier Price'] || row['supplier_price'])
            : undefined,
          unit: row.unit || row.Unit || row['Default Unit'] || 'each',
          isCommon: row.isCommon === 'true' || row['Is Common'] === 'true' || row['is_common'] === 'true',
          isTruckStock: row.isTruckStock === 'true' || row['Is Truck Stock'] === 'true' || row['is_truck_stock'] === 'true',
        };

        // Validate required fields
        if (!partData.partNumber || !partData.name) {
          result.errors.push({
            row: rowNum,
            error: 'Missing required fields: partNumber and name are required',
          });
          continue;
        }

        // Import or update part
        const importResult = await importOrUpdatePart(partData, supplierId);
        if (importResult.imported) {
          result.imported++;
        } else if (importResult.updated) {
          result.updated++;
        }
      } catch (error: any) {
        result.errors.push({
          row: rowNum,
          error: error.message || 'Unknown error',
        });
      }
    }
  } catch (error: any) {
    result.success = false;
    result.errors.push({
      row: 0,
      error: `CSV parsing error: ${error.message}`,
    });
  }

  importLogger.info('CSV import completed', {
    imported: result.imported,
    updated: result.updated,
    errors: result.errors.length,
  });

  return result;
}

/**
 * Import parts from Excel file
 */
export async function importPartsFromExcel(
  excelBuffer: Buffer,
  supplierId?: string,
  sheetName?: string
): Promise<ImportResult> {
  importLogger.debug('Importing parts from Excel', { supplierId, sheetName });

  const result: ImportResult = {
    success: true,
    imported: 0,
    updated: 0,
    errors: [],
    warnings: [],
  };

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(excelBuffer);
    
    const worksheet = sheetName
      ? workbook.getWorksheet(sheetName)
      : workbook.worksheets[0];

    if (!worksheet) {
      throw new Error('Sheet not found');
    }

    const records: any[] = [];
    const headerRow = worksheet.getRow(1);
    const headers: string[] = [];
    
    headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      headers[colNumber] = cell.value?.toString() || `Column${colNumber}`;
    });

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header row
      
      const record: any = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        record[headers[colNumber]] = cell.value?.toString() || '';
      });
      records.push(record);
    });

    for (let i = 0; i < records.length; i++) {
      const row = records[i] as any;
      const rowNum = i + 2; // Account for header row

      try {
        const partData: SupplierPartImport = {
          partNumber: row.partNumber || row['Part Number'] || row['part_number'] || '',
          name: row.name || row.Name || row['Part Name'] || '',
          description: row.description || row.Description || '',
          category: row.category || row.Category || 'Uncategorized',
          supplierSku: row.supplierSku || row['Supplier SKU'] || row['supplier_sku'] || undefined,
          supplierPrice: row.supplierPrice || row['Supplier Price'] || row['supplier_price']
            ? parseFloat(row.supplierPrice || row['Supplier Price'] || row['supplier_price'])
            : undefined,
          unit: row.unit || row.Unit || row['Default Unit'] || 'each',
          isCommon: row.isCommon === true || row['Is Common'] === true || row['is_common'] === true,
          isTruckStock: row.isTruckStock === true || row['Is Truck Stock'] === true || row['is_truck_stock'] === true,
        };

        if (!partData.partNumber || !partData.name) {
          result.errors.push({
            row: rowNum,
            error: 'Missing required fields: partNumber and name are required',
          });
          continue;
        }

        const importResult = await importOrUpdatePart(partData, supplierId);
        if (importResult.imported) {
          result.imported++;
        } else if (importResult.updated) {
          result.updated++;
        }
      } catch (error: any) {
        result.errors.push({
          row: rowNum,
          error: error.message || 'Unknown error',
        });
      }
    }
  } catch (error: any) {
    result.success = false;
    result.errors.push({
      row: 0,
      error: `Excel parsing error: ${error.message}`,
    });
  }

  importLogger.info('Excel import completed', {
    imported: result.imported,
    updated: result.updated,
    errors: result.errors.length,
  });

  return result;
}

/**
 * Import parts from supplier API
 */
export async function importPartsFromSupplierAPI(
  supplierId: string,
  apiConfig?: {
    endpoint?: string;
    authToken?: string;
    format?: 'json' | 'xml';
  }
): Promise<ImportResult> {
  importLogger.debug('Importing parts from supplier API', { supplierId });

  const result: ImportResult = {
    success: true,
    imported: 0,
    updated: 0,
    errors: [],
    warnings: [],
  };

  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
      select: {
        id: true,
        name: true,
        apiConfigJson: true,
      },
    });

    if (!supplier) {
      throw new Error(`Supplier ${supplierId} not found`);
    }

    // Use provided config or supplier's stored config
    const config = apiConfig || (supplier.apiConfigJson as any) || {};

    if (!config.endpoint) {
      throw new Error('API endpoint not configured');
    }

    // Fetch parts from API
    const response = await fetch(config.endpoint, {
      headers: {
        'Authorization': `Bearer ${config.authToken || ''}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Parse API response (format may vary by supplier)
    const parts = Array.isArray(data) ? data : (data.parts || data.items || []);

    for (let i = 0; i < parts.length; i++) {
      const item = parts[i];

      try {
        const partData: SupplierPartImport = {
          partNumber: item.partNumber || item.sku || item.id || '',
          name: item.name || item.description || '',
          description: item.description || item.notes || '',
          category: item.category || 'Uncategorized',
          supplierSku: item.sku || item.supplierSku || undefined,
          supplierPrice: item.price || item.cost || undefined,
          unit: item.unit || 'each',
          isCommon: item.isCommon || false,
          isTruckStock: item.isTruckStock || false,
        };

        if (!partData.partNumber || !partData.name) {
          result.errors.push({
            row: i + 1,
            error: 'Missing required fields: partNumber and name are required',
          });
          continue;
        }

        const importResult = await importOrUpdatePart(partData, supplierId);
        if (importResult.imported) {
          result.imported++;
        } else if (importResult.updated) {
          result.updated++;
        }
      } catch (error: any) {
        result.errors.push({
          row: i + 1,
          error: error.message || 'Unknown error',
        });
      }
    }
  } catch (error: any) {
    result.success = false;
    result.errors.push({
      row: 0,
      error: `API import error: ${error.message}`,
    });
  }

  importLogger.info('Supplier API import completed', {
    supplierId,
    imported: result.imported,
    updated: result.updated,
    errors: result.errors.length,
  });

  return result;
}

/**
 * Import or update a part
 */
async function importOrUpdatePart(
  partData: SupplierPartImport,
  supplierId?: string
): Promise<{ imported: boolean; updated: boolean }> {
  // Check if part exists by partNumber
  const existingPart = partData.partNumber
    ? await prisma.part.findUnique({
        where: { partNumber: partData.partNumber },
      })
    : null;

  let part;
  let imported = false;
  let updated = false;

  if (existingPart) {
    // Update existing part
    part = await prisma.part.update({
      where: { id: existingPart.id },
      data: {
        name: partData.name,
        description: partData.description,
        category: partData.category,
        defaultUnit: partData.unit || 'each',
        isCommon: partData.isCommon ?? existingPart.isCommon,
        isTruckStock: partData.isTruckStock ?? existingPart.isTruckStock,
        importSource: 'supplier_import',
        importedAt: new Date(),
      },
    });
    updated = true;
  } else {
    // Create new part
    part = await prisma.part.create({
      data: {
        partNumber: partData.partNumber,
        name: partData.name,
        description: partData.description,
        category: partData.category,
        defaultUnit: partData.unit || 'each',
        isCommon: partData.isCommon || false,
        isTruckStock: partData.isTruckStock || false,
        importSource: 'supplier_import',
        importedAt: new Date(),
      },
    });
    imported = true;
  }

  // Link to supplier if provided
  if (supplierId && (partData.supplierSku || partData.supplierPrice !== undefined)) {
    await prisma.supplierPart.upsert({
      where: {
        supplierId_partId: {
          supplierId,
          partId: part.id,
        },
      },
      create: {
        supplierId,
        partId: part.id,
        supplierSku: partData.supplierSku || undefined,
        unitPrice: partData.supplierPrice ? partData.supplierPrice.toString() : undefined,
      },
      update: {
        supplierSku: partData.supplierSku || undefined,
        unitPrice: partData.supplierPrice ? partData.supplierPrice.toString() : undefined,
      },
    });
  }

  return { imported, updated };
}

