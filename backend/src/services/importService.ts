/**
 * Import Service
 * Generic service for importing data from CSV/Excel files
 */

import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger';

const importLogger = logger.withContext('ImportService');

export interface ImportResult<T> {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: number;
  errorDetails: Array<{ row: number; error: string; data?: any }>;
  data?: T[];
}

export interface ImportOptions {
  skipHeader?: boolean;
  batchSize?: number;
  validateRow?: (row: any, index: number) => { valid: boolean; error?: string };
  transformRow?: (row: any, index: number) => any;
  onProgress?: (processed: number, total: number) => void;
}

/**
 * Parse CSV file
 */
export function parseCSV(filePath: string, options: ImportOptions = {}): any[] {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      throw new Error('CSV file is empty');
    }

    // Parse CSV line (handles quoted values)
    const parseCSVLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCSVLine(lines[0]);
    const rows: any[] = [];

    const startIndex = options.skipHeader ? 1 : 0;
    for (let i = startIndex; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      const row: any = {};
      
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      
      rows.push(row);
    }

    return rows;
  } catch (error) {
    importLogger.error('Error parsing CSV', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Parse Excel file
 */
export async function parseExcel(filePath: string, options: ImportOptions = {}): Promise<any[]> {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    
    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      throw new Error('No worksheets found in Excel file');
    }

    const data: any[] = [];
    const startRow = options.skipHeader ? 2 : 1;
    
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber < startRow) return;
      
      const rowData: any = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const header = worksheet.getRow(1).getCell(colNumber).value?.toString() || `Column${colNumber}`;
        rowData[header] = cell.value?.toString() || '';
      });
      data.push(rowData);
    });

    return data;
  } catch (error) {
    importLogger.error('Error parsing Excel file', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Generic import function
 */
export async function importData<T>(
  filePath: string,
  processor: (row: any, index: number) => Promise<{ created: boolean; updated: boolean; skipped: boolean; error?: string; data?: T }>,
  options: ImportOptions = {}
): Promise<ImportResult<T>> {
  const result: ImportResult<T> = {
    success: true,
    created: 0,
    updated: 0,
    skipped: 0,
    errors: 0,
    errorDetails: [],
    data: [],
  };

  try {
    const fileExt = path.extname(filePath).toLowerCase();
    let rows: any[];

    // Parse file based on extension
    if (fileExt === '.csv') {
      rows = parseCSV(filePath, options);
    } else if (fileExt === '.xlsx' || fileExt === '.xls') {
      rows = await parseExcel(filePath, options);
    } else {
      throw new Error(`Unsupported file type: ${fileExt}`);
    }

    const total = rows.length;
    const batchSize = options.batchSize || 100;

    // Process rows in batches
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      
      for (let j = 0; j < batch.length; j++) {
        const row = batch[j];
        const index = i + j;

        try {
          // Validate row if validator provided
          if (options.validateRow) {
            const validation = options.validateRow(row, index);
            if (!validation.valid) {
              result.errors++;
              result.errorDetails.push({
                row: index + 1,
                error: validation.error || 'Validation failed',
                data: row,
              });
              continue;
            }
          }

          // Transform row if transformer provided
          const transformedRow = options.transformRow ? options.transformRow(row, index) : row;

          // Process row
          const processResult = await processor(transformedRow, index);

          if (processResult.error) {
            result.errors++;
            result.errorDetails.push({
              row: index + 1,
              error: processResult.error,
              data: row,
            });
          } else if (processResult.created) {
            result.created++;
            if (processResult.data) {
              result.data!.push(processResult.data);
            }
          } else if (processResult.updated) {
            result.updated++;
            if (processResult.data) {
              result.data!.push(processResult.data);
            }
          } else if (processResult.skipped) {
            result.skipped++;
          }

          // Progress callback
          if (options.onProgress) {
            options.onProgress(index + 1, total);
          }
        } catch (error: any) {
          result.errors++;
          result.errorDetails.push({
            row: index + 1,
            error: error.message || 'Processing error',
            data: row,
          });
        }
      }
    }

    result.success = result.errors === 0;
    return result;
  } catch (error: any) {
    importLogger.error('Error importing data', error instanceof Error ? error : new Error(String(error)));
    result.success = false;
    result.errorDetails.push({
      row: 0,
      error: error.message || 'Import failed',
    });
    return result;
  }
}

/**
 * Clean up temporary file
 */
export function cleanupTempFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      importLogger.debug('Cleaned up temporary file', { filePath });
    }
  } catch (error) {
    importLogger.error('Error cleaning up temp file', error instanceof Error ? error : new Error(String(error)));
  }
}

