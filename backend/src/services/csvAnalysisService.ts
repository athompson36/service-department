/**
 * CSV Analysis Service
 * Uses AI to analyze CSV files and intelligently map columns to database fields
 * The AI has full context about the database structure and maintenance rules
 */

import { executeAgentTask } from './aiAgentService';
import { readFileSync } from 'fs';
import { join } from 'path';

export interface ColumnMapping {
  name: string;              // Maps to: name
  partNumber?: string;       // Maps to: partNumber
  category?: string;         // Maps to: category
  description?: string;      // Maps to: description
  defaultUnit?: string;      // Maps to: defaultUnit
  size?: string;             // Optional metadata
  type?: string;             // Optional metadata
  material?: string;         // Optional metadata
  notes?: string;            // Optional metadata
}

export interface CSVAnalysisResult {
  mappings: {
    name: string;              // Column name for part name
    partNumber?: string;      // Column name for part number
    category?: string;        // Column name for category
    description?: string;     // Column name for description
    defaultUnit?: string;     // Column name for default unit
    [key: string]: string | undefined; // Other columns
  };
  sampleRows: Array<Record<string, string>>;
  confidence: number;
  detectedFormat: string;
  reasoning?: string;         // AI's reasoning for the mappings
}

/**
 * Get database maintenance context
 */
function getDatabaseContext(): string {
  try {
    const contextPath = join(__dirname, '../../config/ai-contexts/parts-database-maintenance-context.txt');
    return readFileSync(contextPath, 'utf-8');
  } catch (error) {
    return `You are an expert parts database maintenance AI for an electrical contracting business.
Your role is to maintain a perfect, organized parts database.

DATABASE SCHEMA:
The Part table has the following fields:
- name (REQUIRED): Part/material name
- partNumber (optional): Part number, SKU, item number, or identifier
- category (REQUIRED): Category or type of part (e.g., "Conduit", "Wire", "Boxes")
- description (optional): Description of the part
- defaultUnit (REQUIRED, default "each"): Unit of measurement (e.g., "each", "ft", "lb", "box", "roll")

CRITICAL DISTINCTION:
- category: Describes WHAT KIND of part it is (e.g., "Conduit", "Wire", "Boxes", "Switches", "Breakers")
- defaultUnit: Describes HOW the part is measured/sold (e.g., "each", "ft", "lb", "box", "roll", "piece")

These are COMPLETELY DIFFERENT fields. Never confuse them.`;
  }
}

/**
 * Analyze CSV file structure and map columns to database fields
 */
export async function analyzeCSVStructure(
  headers: string[],
  sampleRows: Array<Record<string, string>>,
  maxSampleRows: number = 5
): Promise<CSVAnalysisResult> {
  try {
    // Prepare sample data for AI analysis
    const sampleData = sampleRows.slice(0, maxSampleRows).map(row => {
      const sample: Record<string, string> = {};
      headers.forEach(header => {
        sample[header] = row[header] || '';
      });
      return sample;
    });

    const databaseContext = getDatabaseContext();
    
    // Analyze the actual values in the CSV to help the AI understand
    const valueAnalysis: Record<string, { samples: string[], looksLike: string[] }> = {};
    headers.forEach(header => {
      const samples = sampleData
        .map(row => (row[header] || '').trim())
        .filter(val => val.length > 0)
        .slice(0, 5);
      
      const looksLike: string[] = [];
      
      // Check if values look like units
      const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg', 'pack', 'gal', 'oz', 'in', 'yd', 'meter', 'm', 'cm'];
      if (samples.some(val => unitKeywords.some(kw => val.toLowerCase() === kw || val.toLowerCase().includes(kw)))) {
        looksLike.push('unit');
      }
      
      // Check if values look like categories
      const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet', 'fixture', 'cable', 'connector', 'fitting', 'panel', 'lighting'];
      if (samples.some(val => categoryKeywords.some(kw => val.toLowerCase().includes(kw)))) {
        looksLike.push('category');
      }
      
      // Check if values look like part numbers (alphanumeric codes)
      if (samples.some(val => /^[A-Z0-9\-_]+$/i.test(val) && val.length >= 3 && val.length <= 20)) {
        looksLike.push('partNumber');
      }
      
      valueAnalysis[header] = { samples, looksLike };
    });

    const prompt = `You are maintaining a parts database for an electrical contracting business. Your task is to analyze this CSV file and correctly map each column to the appropriate database field.

DATABASE SCHEMA:
The Part table has these fields:
- name (REQUIRED): Part/material name
- partNumber (optional): Part number, SKU, item number
- category (REQUIRED): Category/type of part (e.g., "Conduit", "Wire", "Boxes", "Switches", "Breakers")
- description (optional): Description of the part
- defaultUnit (REQUIRED, default "each"): Unit of measurement (e.g., "each", "ft", "lb", "box", "roll", "piece")

CRITICAL DISTINCTION - These are DIFFERENT fields:
- category: Describes WHAT KIND of part (e.g., "Conduit", "Wire", "Boxes") - these are part TYPES
- defaultUnit: Describes HOW the part is measured (e.g., "each", "ft", "lb", "box") - these are MEASUREMENT UNITS

CSV FILE TO ANALYZE:
Headers: ${headers.join(', ')}

Sample Data (first ${sampleData.length} rows):
${JSON.stringify(sampleData, null, 2)}

Value Analysis (what each column's values look like):
${JSON.stringify(valueAnalysis, null, 2)}

YOUR TASK:
1. Examine the CSV headers AND the actual sample values
2. For each database field, determine which CSV column contains that data
3. CRITICALLY IMPORTANT: 
   - If a column contains values like "Conduit", "Wire", "Boxes", "Switches" → map to "category"
   - If a column contains values like "ft", "each", "lb", "box", "roll" → map to "defaultUnit"
   - NEVER map a unit column to category or vice versa
4. Consider common column name variations:
   - Name: "Name", "Part Name", "Item", "Product", "Material", "Description"
   - Part Number: "Item #", "Part #", "Part Number", "SKU", "Item Number", "Product Code", "Model"
   - Category: "Category", "Type", "Class", "Group", "Classification"
   - Description: "Description", "Details", "Notes", "Comments"
   - Unit: "Unit", "UOM", "Unit of Measure", "Measurement", "Default Unit", "Units"

5. Return a JSON object with:
   - mappings: Object mapping database field names to CSV column names
   - detectedFormat: Brief description of the detected format
   - confidence: Confidence level 0-1
   - reasoning: Explain your mapping decisions, especially how you distinguished category from unit

Example response:
{
  "mappings": {
    "name": "Name",
    "partNumber": "Item #",
    "category": "Category",
    "description": "Description",
    "defaultUnit": "Unit"
  },
  "detectedFormat": "Standard parts list with item numbers",
  "confidence": 0.95,
  "reasoning": "The 'Category' column contains values like 'Conduit' and 'Wire' (part types), so it maps to category. The 'Unit' column contains values like 'ft' and 'each' (measurement units), so it maps to defaultUnit."
}

REMEMBER: You are maintaining a database. Accuracy is critical. If you're unsure, use the value analysis to guide you.`;

    console.log('[CSV Analysis] ============================================');
    console.log('[CSV Analysis] CALLING AI TO ANALYZE CSV STRUCTURE');
    console.log('[CSV Analysis] Agent: master-ai');
    console.log('[CSV Analysis] Headers:', headers);
    console.log('[CSV Analysis] Sample rows:', JSON.stringify(sampleData.slice(0, 2), null, 2));
    console.log('[CSV Analysis] Value analysis:', JSON.stringify(valueAnalysis, null, 2));
    console.log('[CSV Analysis] Database context loaded:', databaseContext.substring(0, 100) + '...');
    
    try {
      const response = await executeAgentTask({
        agentId: 'master-ai',
        messages: [
          {
            role: 'system',
            content: `${databaseContext}

You are analyzing a CSV file to import parts into this database. Your job is to correctly map each CSV column to the appropriate database field. You have full context about the database structure and maintenance rules. Be extremely careful to distinguish between category (part type) and defaultUnit (measurement unit) - they are completely different fields.`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        responseFormat: 'json_object',
      });

      console.log('[CSV Analysis] ✅ AI RESPONSE RECEIVED');
      console.log('[CSV Analysis] AI raw response:', response);
      const analysis = JSON.parse(response) as CSVAnalysisResult;
      console.log('[CSV Analysis] Parsed analysis:', JSON.stringify(analysis, null, 2));
      
      // CRITICAL VALIDATION: Check if mappings make sense
      if (analysis.mappings.category && analysis.mappings.defaultUnit) {
        console.log(`[CSV Analysis] Category column: "${analysis.mappings.category}"`);
        console.log(`[CSV Analysis] Unit column: "${analysis.mappings.defaultUnit}"`);
        
        // Check sample values to verify
        const categoryCol = analysis.mappings.category;
        const unitCol = analysis.mappings.defaultUnit;
        const categorySamples = sampleData.slice(0, 3).map(row => (row[categoryCol] || '').toLowerCase().trim());
        const unitSamples = sampleData.slice(0, 3).map(row => (row[unitCol] || '').toLowerCase().trim());
        
        console.log(`[CSV Analysis] Category column samples: ${categorySamples.join(', ')}`);
        console.log(`[CSV Analysis] Unit column samples: ${unitSamples.join(', ')}`);
        
        const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg'];
        const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet'];
        
        const categoryLooksLikeUnit = categorySamples.some(val => unitKeywords.some(kw => val === kw || val.includes(kw)));
        const unitLooksLikeCategory = unitSamples.some(val => categoryKeywords.some(kw => val.includes(kw)));
        
        if (categoryLooksLikeUnit) {
          console.error(`[CSV Analysis] ⚠️ WARNING: Category column "${categoryCol}" contains unit values!`);
        }
        if (unitLooksLikeCategory) {
          console.error(`[CSV Analysis] ⚠️ WARNING: Unit column "${unitCol}" contains category values!`);
        }
      }
      
      console.log('[CSV Analysis] ============================================');

    // Validate mappings
    if (!analysis.mappings || !analysis.mappings.name) {
      throw new Error('AI analysis failed to identify required "name" column');
    }

    // CRITICAL: Validate that category and defaultUnit are not the same column
    if (analysis.mappings.category && analysis.mappings.defaultUnit && 
        analysis.mappings.category === analysis.mappings.defaultUnit) {
      console.warn('[CSV Analysis] WARNING: Category and Unit mapped to same column! Checking sample data...');
      
      // Check sample values to determine which is correct
      const columnName = analysis.mappings.category;
      const sampleValues = sampleData.slice(0, 3).map(row => (row[columnName] || '').toLowerCase().trim());
      
      const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg', 'pack', 'gal', 'oz', 'in', 'yd'];
      const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet', 'fixture', 'cable'];
      
      const looksLikeUnit = sampleValues.some(val => 
        unitKeywords.some(keyword => val === keyword || val.includes(keyword))
      );
      const looksLikeCategory = sampleValues.some(val => 
        categoryKeywords.some(keyword => val.includes(keyword))
      );
      
      if (looksLikeUnit && !looksLikeCategory) {
        console.warn(`[CSV Analysis] Column "${columnName}" appears to be a UNIT column, not category. Fixing mapping.`);
        analysis.mappings.defaultUnit = columnName;
        delete analysis.mappings.category;
      } else if (looksLikeCategory && !looksLikeUnit) {
        console.warn(`[CSV Analysis] Column "${columnName}" appears to be a CATEGORY column, not unit. Fixing mapping.`);
        analysis.mappings.category = columnName;
        delete analysis.mappings.defaultUnit;
      } else {
        console.warn(`[CSV Analysis] Ambiguous column "${columnName}". Keeping as category, unit will default to "each".`);
        delete analysis.mappings.defaultUnit;
      }
    }

    // Ensure confidence is set
    if (analysis.confidence === undefined) {
      analysis.confidence = 0.8; // Default confidence
    }

    // Add sample rows for reference
    analysis.sampleRows = sampleData;
    
    console.log('[CSV Analysis] Final mappings:', JSON.stringify(analysis.mappings, null, 2));

    return analysis;
    } catch (aiError: any) {
      console.error('[CSV Analysis] ❌ AI ANALYSIS FAILED!');
      console.error('[CSV Analysis] Error:', aiError.message);
      console.error('[CSV Analysis] Stack:', aiError.stack);
      console.error('[CSV Analysis] Falling back to heuristics...');
      
      // Fallback to basic heuristics
      return fallbackColumnMapping(headers, sampleRows);
    }
  } catch (error: any) {
    console.error('[CSV Analysis] ❌ CRITICAL ERROR in analyzeCSVStructure:', error);
    console.error('[CSV Analysis] Error message:', error.message);
    console.error('[CSV Analysis] Stack:', error.stack);
    
    // Fallback to basic heuristics
    return fallbackColumnMapping(headers, sampleRows);
  }
}

/**
 * Fallback column mapping using heuristics
 */
function fallbackColumnMapping(
  headers: string[],
  sampleRows: Array<Record<string, string>>
): CSVAnalysisResult {
  const mappings: CSVAnalysisResult['mappings'] = {
    name: '',
  };
  
  // Find name column
  const nameCandidates = ['name', 'part name', 'item', 'product', 'material', 'description'];
  mappings.name = findBestMatch(headers, nameCandidates) || headers[0] || 'Name';

  // Find part number column
  const partNumberCandidates = ['item #', 'part #', 'part number', 'sku', 'item number', 'product code', 'model', 'item#', 'part#'];
  const partNumberCol = findBestMatch(headers, partNumberCandidates);
  if (partNumberCol) {
    mappings.partNumber = partNumberCol;
  }

  // Find category column
  const categoryCandidates = ['category', 'type', 'class', 'group', 'classification'];
  const categoryCol = findBestMatch(headers, categoryCandidates);
  if (categoryCol) {
    mappings.category = categoryCol;
  }

  // Find description column (but not if it's already used for name)
  if (mappings.name.toLowerCase() !== 'description') {
    const descCandidates = ['description', 'details', 'notes', 'comments'];
    const descCol = findBestMatch(headers, descCandidates);
    if (descCol) {
      mappings.description = descCol;
    }
  }

  // Find unit column - be careful not to confuse with category
  const unitCandidates = ['unit', 'default unit', 'uom', 'unit of measure', 'measurement', 'units'];
  const unitCol = findBestMatch(headers, unitCandidates);
  if (unitCol) {
    // Verify it's actually a unit column by checking sample values
    const sampleValues = sampleRows.slice(0, 3).map(row => (row[unitCol] || '').toLowerCase().trim());
    const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg', 'pack', 'gal', 'oz', 'in', 'yd'];
    const looksLikeUnit = sampleValues.some(val => 
      unitKeywords.some(keyword => val === keyword || val.includes(keyword))
    );
    
    if (looksLikeUnit || !mappings.category || mappings.category !== unitCol) {
      mappings.defaultUnit = unitCol;
    }
  }

  return {
    mappings: mappings as CSVAnalysisResult['mappings'],
    sampleRows: sampleRows.slice(0, 5),
    confidence: 0.7,
    detectedFormat: 'Heuristic mapping (AI analysis unavailable)',
  };
}

/**
 * Find best matching column name from candidates
 */
function findBestMatch(headers: string[], candidates: string[]): string | undefined {
  for (const candidate of candidates) {
    const found = headers.find(h => 
      h.toLowerCase().trim() === candidate.toLowerCase() ||
      h.toLowerCase().trim().includes(candidate.toLowerCase()) ||
      candidate.toLowerCase().includes(h.toLowerCase().trim())
    );
    if (found) {
      return found;
    }
  }
  return undefined;
}

/**
 * Map CSV row to database format using column mappings
 */
export function mapCSVRowToPart(
  row: Record<string, string>,
  mappings: CSVAnalysisResult['mappings']
): Partial<ColumnMapping> {
  console.log('[mapCSVRowToPart] Mappings received:', JSON.stringify(mappings, null, 2));
  console.log('[mapCSVRowToPart] Row data:', JSON.stringify(row, null, 2));
  
  const part: Partial<ColumnMapping> = {};

  // Required: name
  if (mappings.name && row[mappings.name]) {
    part.name = String(row[mappings.name]).trim();
    console.log(`[mapCSVRowToPart] Mapped name from column "${mappings.name}": "${part.name}"`);
  }

  // Optional: partNumber
  if (mappings.partNumber && row[mappings.partNumber]) {
    part.partNumber = String(row[mappings.partNumber]).trim();
    console.log(`[mapCSVRowToPart] Mapped partNumber from column "${mappings.partNumber}": "${part.partNumber}"`);
  }

  // Optional: category
  if (mappings.category && row[mappings.category]) {
    const categoryValue = String(row[mappings.category]).trim();
    part.category = categoryValue;
    console.log(`[mapCSVRowToPart] Mapped category from column "${mappings.category}": "${categoryValue}"`);
    
    // CRITICAL CHECK: If category value looks like a unit, log warning
    const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg', 'pack', 'gal', 'oz', 'in', 'yd'];
    if (unitKeywords.some(kw => categoryValue.toLowerCase() === kw || categoryValue.toLowerCase().includes(kw))) {
      console.error(`[mapCSVRowToPart] ERROR: Category column "${mappings.category}" contains unit value "${categoryValue}"! This is WRONG!`);
    }
  } else {
    part.category = 'Uncategorized';
    console.log('[mapCSVRowToPart] No category mapping found, using default "Uncategorized"');
  }

  // Optional: description
  if (mappings.description && row[mappings.description]) {
    part.description = String(row[mappings.description]).trim();
    console.log(`[mapCSVRowToPart] Mapped description from column "${mappings.description}": "${part.description}"`);
  }

  // Optional: defaultUnit
  if (mappings.defaultUnit && row[mappings.defaultUnit]) {
    const unitValue = String(row[mappings.defaultUnit]).trim().toLowerCase();
    part.defaultUnit = unitValue;
    console.log(`[mapCSVRowToPart] Mapped defaultUnit from column "${mappings.defaultUnit}": "${unitValue}"`);
    
    // CRITICAL CHECK: If unit value looks like a category, log warning
    const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet', 'fixture', 'cable'];
    if (categoryKeywords.some(kw => unitValue.includes(kw))) {
      console.error(`[mapCSVRowToPart] ERROR: Unit column "${mappings.defaultUnit}" contains category value "${unitValue}"! This is WRONG!`);
    }
  } else {
    part.defaultUnit = 'each';
    console.log('[mapCSVRowToPart] No defaultUnit mapping found, using default "each"');
  }
  
  console.log('[mapCSVRowToPart] Final mapped part:', JSON.stringify(part, null, 2));
  
  return part;

  // Store other columns as metadata if needed
  Object.keys(row).forEach(key => {
    if (![mappings.name, mappings.partNumber, mappings.category, mappings.description, mappings.defaultUnit].includes(key)) {
      if (row[key] && row[key].trim()) {
        // Store in metadata (could be expanded later)
        if (key.toLowerCase().includes('size')) {
          part.size = String(row[key]).trim();
        } else if (key.toLowerCase().includes('type')) {
          part.type = String(row[key]).trim();
        } else if (key.toLowerCase().includes('material')) {
          part.material = String(row[key]).trim();
        } else if (key.toLowerCase().includes('note')) {
          part.notes = String(row[key]).trim();
        }
      }
    }
  });

  return part;
}

