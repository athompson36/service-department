/**
 * Enhanced Vendor Material Import Service
 * Uses AI to intelligently categorize columns, summarize descriptions, and request clarifications
 */

import { executeAgentTask } from './aiAgentService';
import { readFileSync } from 'fs';
import { join } from 'path';
import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { analyzeCSVStructure, mapCSVRowToPart, CSVAnalysisResult } from './csvAnalysisService';
import { analyzeAndNormalizePart, analyzeAndNormalizePartsBatch } from './partsDatabaseMaintenanceService';

const importLogger = logger.withContext('VendorMaterialImportService');

export interface VendorImportResult {
  success: boolean;
  imported: number;
  updated: number;
  errors: Array<{ row: number; error: string }>;
  warnings: Array<{ row: number; warning: string }>;
  clarifications: Array<{
    column: string;
    issue: string;
    sampleValues: string[];
    suggestedMappings: Array<{ field: string; confidence: number; reasoning: string }>;
  }>;
  analysisResult?: CSVAnalysisResult;
}

export interface ClarificationRequest {
  column: string;
  issue: string;
  sampleValues: string[];
  possibleMappings: Array<{
    field: string;
    confidence: number;
    reasoning: string;
  }>;
  question: string;
}

/**
 * Get database maintenance context
 */
function getDatabaseContext(): string {
  try {
    const contextPath = join(__dirname, '../../config/ai-contexts/parts-database-maintenance-context.txt');
    return readFileSync(contextPath, 'utf-8');
  } catch (error) {
    return 'You are an expert parts database maintenance AI for an electrical contracting business.';
  }
}

/**
 * Enhanced column categorization with AI
 * Analyzes columns and requests clarification when ambiguous
 */
export async function categorizeColumnsWithAI(
  headers: string[],
  sampleRows: Array<Record<string, string>>,
  maxSamples: number = 10
): Promise<{
  mappings: CSVAnalysisResult['mappings'];
  clarifications: ClarificationRequest[];
  confidence: number;
}> {
  importLogger.debug('Categorizing columns with AI', { headers, sampleCount: sampleRows.length });

  // First, use existing CSV analysis
  const analysis = await analyzeCSVStructure(headers, sampleRows, maxSamples);

  // Then, check for ambiguous columns that need clarification
  const clarifications: ClarificationRequest[] = [];

  // Check each column for ambiguity
  for (const header of headers) {
    const samples = sampleRows
      .slice(0, maxSamples)
      .map(row => (row[header] || '').trim())
      .filter(val => val.length > 0);

    if (samples.length === 0) continue;

    // Check if column could map to multiple fields
    const possibleMappings: Array<{ field: string; confidence: number; reasoning: string }> = [];

    // Check if it could be name
    if (samples.some(val => val.length > 5 && val.length < 100)) {
      possibleMappings.push({
        field: 'name',
        confidence: 0.7,
        reasoning: 'Values are descriptive text of reasonable length',
      });
    }

    // Check if it could be partNumber
    if (samples.some(val => /^[A-Z0-9\-_]+$/i.test(val) && val.length >= 3 && val.length <= 20)) {
      possibleMappings.push({
        field: 'partNumber',
        confidence: 0.8,
        reasoning: 'Values are alphanumeric codes typical of part numbers',
      });
    }

    // Check if it could be category
    const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet', 'fixture', 'cable'];
    if (samples.some(val => categoryKeywords.some(kw => val.toLowerCase().includes(kw)))) {
      possibleMappings.push({
        field: 'category',
        confidence: 0.9,
        reasoning: 'Values contain electrical category keywords',
      });
    }

    // Check if it could be unit
    const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg', 'pack', 'gal', 'oz'];
    if (samples.some(val => unitKeywords.some(kw => val.toLowerCase() === kw || val.toLowerCase().includes(kw)))) {
      possibleMappings.push({
        field: 'defaultUnit',
        confidence: 0.9,
        reasoning: 'Values are standard measurement units',
      });
    }

    // Check if it could be description
    if (samples.some(val => val.length > 50)) {
      possibleMappings.push({
        field: 'description',
        confidence: 0.6,
        reasoning: 'Values are longer descriptive text',
      });
    }

    // If multiple mappings are possible and none is definitive, request clarification
    if (possibleMappings.length > 1) {
      const mappedField = Object.values(analysis.mappings).find(m => m === header);
      if (!mappedField || possibleMappings.some(pm => pm.field === mappedField && pm.confidence < 0.8)) {
        clarifications.push({
          column: header,
          issue: `Column "${header}" could map to multiple fields`,
          sampleValues: samples.slice(0, 5),
          possibleMappings,
          question: `Which database field should column "${header}" map to? Sample values: ${samples.slice(0, 3).join(', ')}`,
        });
      }
    }
  }

  return {
    mappings: analysis.mappings,
    clarifications,
    confidence: analysis.confidence,
  };
}

/**
 * Summarize description using AI
 */
export async function summarizeDescription(
  originalDescription: string,
  partName?: string,
  partNumber?: string
): Promise<string> {
  if (!originalDescription || originalDescription.trim().length === 0) {
    return '';
  }

  // If description is already short and clear, return as-is
  if (originalDescription.length <= 100 && originalDescription.split(' ').length <= 15) {
    return originalDescription;
  }

  try {
    const context = getDatabaseContext();
    
    const prompt = `Summarize this part description into a short, industry-standard description (20-60 words maximum):

Part Name: ${partName || 'N/A'}
Part Number: ${partNumber || 'N/A'}
Original Description: ${originalDescription}

Requirements:
1. Extract key specifications: size, material, type, voltage, temperature rating, color, certifications
2. Remove vendor-specific marketing language
3. Use standard electrical terminology
4. Be concise (20-60 words maximum)
5. Use comma-separated format for multiple specs

Return ONLY the summarized description, nothing else.`;

    const response = await executeAgentTask({
      agentId: 'master-ai',
      messages: [
        {
          role: 'system',
          content: `${context}

You are summarizing part descriptions. Be concise, use standard terminology, and extract key specifications.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    const summarized = response.trim();
    
    // Validate length
    if (summarized.length > 200) {
      importLogger.warn('AI summary too long, truncating', { original: originalDescription, summarized });
      return summarized.substring(0, 200) + '...';
    }

    return summarized;
  } catch (error: any) {
    importLogger.error('Error summarizing description', { error: error.message, originalDescription });
    // Fallback: return original if AI fails
    return originalDescription.length > 200 ? originalDescription.substring(0, 200) + '...' : originalDescription;
  }
}

/**
 * Import vendor material list with AI-powered processing
 */
export async function importVendorMaterialList(
  fileContent: Buffer | string,
  supplierId: string,
  options: {
    fileType: 'csv' | 'excel';
    skipHeader?: boolean;
    delimiter?: string;
    sheetName?: string;
    autoResolveClarifications?: boolean; // If true, use best guess for clarifications
  }
): Promise<VendorImportResult> {
  importLogger.info('Starting vendor material import', { supplierId, fileType: options.fileType });

  const result: VendorImportResult = {
    success: true,
    imported: 0,
    updated: 0,
    errors: [],
    warnings: [],
    clarifications: [],
  };

  try {
    // Verify supplier exists
    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!supplier) {
      throw new Error(`Supplier ${supplierId} not found`);
    }

    // Parse file based on type
    let headers: string[] = [];
    let rows: Array<Record<string, string>> = [];

    if (options.fileType === 'csv') {
      const csvParse = require('csv-parse/sync').parse;
      const records = csvParse(fileContent, {
        columns: !options.skipHeader,
        skip_empty_lines: true,
        delimiter: options.delimiter || ',',
        trim: true,
      });

      if (options.skipHeader && records.length > 0) {
        headers = Object.keys(records[0]);
        rows = records;
      } else {
        headers = records[0] || [];
        rows = records.slice(1);
      }
    } else {
      // Excel
      const ExcelJS = require('exceljs');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(fileContent);
      
      const worksheet = options.sheetName
        ? workbook.getWorksheet(options.sheetName)
        : workbook.worksheets[0];

      if (!worksheet) {
        throw new Error('Sheet not found');
      }

      const headerRow = worksheet.getRow(1);
      headers = [];
      headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headers[colNumber] = cell.value?.toString() || `Column${colNumber}`;
      });

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header
        
        const record: Record<string, string> = {};
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          record[headers[colNumber]] = cell.value?.toString() || '';
        });
        rows.push(record);
      });
    }

    if (headers.length === 0 || rows.length === 0) {
      throw new Error('File appears to be empty or has no data rows');
    }

    importLogger.debug('File parsed', { headers, rowCount: rows.length });

    // Categorize columns with AI
    const categorization = await categorizeColumnsWithAI(headers, rows.slice(0, 20), 20);
    result.analysisResult = {
      mappings: categorization.mappings,
      sampleRows: rows.slice(0, 5),
      confidence: categorization.confidence,
      detectedFormat: 'Vendor material list',
    };

    // Handle clarifications
    if (categorization.clarifications.length > 0) {
      if (options.autoResolveClarifications) {
        // Use best guess (highest confidence mapping)
        for (const clarification of categorization.clarifications) {
          const bestMapping = clarification.possibleMappings.reduce((best, current) =>
            current.confidence > best.confidence ? current : best
          );
          categorization.mappings[bestMapping.field as keyof typeof categorization.mappings] = clarification.column;
          result.warnings.push({
            row: 0,
            warning: `Auto-resolved clarification for column "${clarification.column}": mapped to ${bestMapping.field} (confidence: ${bestMapping.confidence})`,
          });
        }
      } else {
        // Store clarifications for user to resolve
        result.clarifications = categorization.clarifications.map(c => ({
          column: c.column,
          issue: c.issue,
          sampleValues: c.sampleValues,
          suggestedMappings: c.possibleMappings,
        }));
      }
    }

    // Process each row
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // Account for header row

      try {
        // Map CSV row to part structure
        const mappedPart = mapCSVRowToPart(row, categorization.mappings);

        if (!mappedPart.name || mappedPart.name.trim() === '') {
          result.errors.push({
            row: rowNum,
            error: 'Missing required field: name',
          });
          continue;
        }

        // Summarize description if provided
        let description = mappedPart.description;
        if (description && description.length > 100) {
          try {
            description = await summarizeDescription(description, mappedPart.name, mappedPart.partNumber);
            importLogger.debug('Description summarized', {
              original: mappedPart.description?.substring(0, 50),
              summarized: description?.substring(0, 50),
            });
          } catch (error: any) {
            importLogger.warn('Failed to summarize description', { error: error.message });
            // Continue with original description
          }
        }

        // Normalize part using AI
        const normalized = await analyzeAndNormalizePart({
          name: mappedPart.name || '',
          description,
          partNumber: mappedPart.partNumber,
          category: mappedPart.category || 'Uncategorized',
          defaultUnit: mappedPart.defaultUnit || 'each',
        });

        // Import or update part
        const existingPart = mappedPart.partNumber
          ? await prisma.part.findUnique({
              where: { partNumber: mappedPart.partNumber },
            })
          : null;

        let part;
        if (existingPart) {
          // Update existing part
          part = await prisma.part.update({
            where: { id: existingPart.id },
            data: {
              name: normalized.name,
              description: normalized.description || description,
              category: normalized.category,
              defaultUnit: normalized.defaultUnit,
              importSource: `vendor_${supplier.name}_${new Date().toISOString()}`,
              importedAt: new Date(),
            },
          });
          result.updated++;
        } else {
          // Create new part
          part = await prisma.part.create({
            data: {
              name: normalized.name,
              partNumber: normalized.partNumber,
              description: normalized.description || description,
              category: normalized.category,
              defaultUnit: normalized.defaultUnit,
              importSource: `vendor_${supplier.name}_${new Date().toISOString()}`,
              importedAt: new Date(),
            },
          });
          result.imported++;
        }

        // Link to supplier
        const supplierSku = row[categorization.mappings.partNumber || ''] || mappedPart.partNumber;
        const supplierPrice = row['Price'] || row['Cost'] || row['Unit Price'] || row['Unit Cost'];
        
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
            supplierSku: supplierSku || undefined,
            lastCost: supplierPrice ? parseFloat(supplierPrice.toString()) : undefined,
            lastCostUpdatedAt: supplierPrice ? new Date() : undefined,
            importSource: `vendor_import_${new Date().toISOString()}`,
          },
          update: {
            supplierSku: supplierSku || undefined,
            lastCost: supplierPrice ? parseFloat(supplierPrice.toString()) : undefined,
            lastCostUpdatedAt: supplierPrice ? new Date() : undefined,
          },
        });

        if (normalized.flags && normalized.flags.length > 0) {
          result.warnings.push({
            row: rowNum,
            warning: `Part "${normalized.name}" flagged: ${normalized.flags.join(', ')}`,
          });
        }
      } catch (error: any) {
        result.errors.push({
          row: rowNum,
          error: error.message || 'Unknown error',
        });
      }
    }

    importLogger.info('Vendor material import completed', {
      supplierId,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors.length,
      clarifications: result.clarifications.length,
    });

    return result;
  } catch (error: any) {
    importLogger.error('Vendor material import failed', { error: error.message });
    result.success = false;
    result.errors.push({
      row: 0,
      error: error.message || 'Unknown error',
    });
    return result;
  }
}

