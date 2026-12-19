/**
 * Export Utilities
 * 
 * Provides functionality to export data in various formats (CSV, Excel, PDF)
 */

import { Response } from 'express';
import { logger } from './logger';

const exportLogger = logger.withContext('Export');

/**
 * Export data as CSV
 */
export function exportToCSV(
  res: Response,
  data: any[],
  filename: string,
  headers?: string[]
): void {
  try {
    if (data.length === 0) {
      res.status(400).json({ error: { message: 'No data to export' } });
      return;
    }

    // Get headers from first object if not provided
    const csvHeaders = headers || Object.keys(data[0]);

    // Create CSV content
    const csvRows: string[] = [];

    // Add header row
    csvRows.push(csvHeaders.map(h => escapeCSV(h)).join(','));

    // Add data rows
    for (const row of data) {
      const values = csvHeaders.map(header => {
        const value = getNestedValue(row, header);
        return escapeCSV(value !== null && value !== undefined ? String(value) : '');
      });
      csvRows.push(values.join(','));
    }

    const csvContent = csvRows.join('\n');

    // Set response headers
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);

    res.send(csvContent);
    exportLogger.info(`Exported ${data.length} rows to CSV: ${filename}`);
  } catch (error: any) {
    exportLogger.error('Error exporting to CSV', error);
    res.status(500).json({ error: { message: 'Failed to export CSV', code: 'EXPORT_ERROR' } });
  }
}

/**
 * Export data as JSON
 */
export function exportToJSON(
  res: Response,
  data: any[],
  filename: string
): void {
  try {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);

    res.json({ data });
    exportLogger.info(`Exported ${data.length} items to JSON: ${filename}`);
  } catch (error: any) {
    exportLogger.error('Error exporting to JSON', error);
    res.status(500).json({ error: { message: 'Failed to export JSON', code: 'EXPORT_ERROR' } });
  }
}

/**
 * Get nested value from object using dot notation
 */
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, prop) => current?.[prop], obj);
}

function neutralizeSpreadsheetFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escape CSV value (with spreadsheet formula injection neutralization)
 */
function escapeCSV(value: string): string {
  const safe = neutralizeSpreadsheetFormula(value);
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Export data as Excel using ExcelJS
 */
export async function exportToExcel(
  res: Response,
  data: any[],
  filename: string,
  headers?: string[]
): Promise<void> {
  try {
    if (data.length === 0) {
      res.status(400).json({ error: { message: 'No data to export' } });
      return;
    }

    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sheet1');

    // Get headers from first object if not provided
    const excelHeaders = headers || Object.keys(data[0]);

    // Add header row
    worksheet.addRow(excelHeaders);

    // Add data rows
    for (const row of data) {
      const values = excelHeaders.map(header => {
        const value = getNestedValue(row, header);
        return value !== null && value !== undefined ? neutralizeSpreadsheetFormula(String(value)) : '';
      });
      worksheet.addRow(values);
    }

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Auto-fit columns
    worksheet.columns.forEach((column, index) => {
      column.width = Math.max(
        excelHeaders[index]?.length || 10,
        ...data.map(row => {
          const value = getNestedValue(row, excelHeaders[index]);
          return value ? String(value).length : 0;
        })
      ) + 2;
    });

    // Set response headers
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);

    // Write to response
    await workbook.xlsx.write(res);
    res.end();
    
    exportLogger.info(`Exported ${data.length} rows to Excel: ${filename}`);
  } catch (error: any) {
    exportLogger.error('Error exporting to Excel', error);
    res.status(500).json({ error: { message: 'Failed to export Excel', code: 'EXPORT_ERROR' } });
  }
}

/**
 * Export data as PDF
 * Note: This is a placeholder - implement with a PDF library like 'pdfkit' or 'puppeteer'
 */
export function exportToPDF(
  res: Response,
  data: any[],
  filename: string,
  title?: string
): void {
  try {
    // Placeholder - would need PDF library implementation
    exportLogger.warn('PDF export not yet implemented');
    res.status(501).json({ 
      error: { 
        message: 'PDF export not yet implemented', 
        code: 'NOT_IMPLEMENTED' 
      } 
    });
  } catch (error: any) {
    exportLogger.error('Error exporting to PDF', error);
    res.status(500).json({ error: { message: 'Failed to export PDF', code: 'EXPORT_ERROR' } });
  }
}

