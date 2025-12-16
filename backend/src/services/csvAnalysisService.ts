/**
 * CSV Analysis Service
 * Uses AI to analyze CSV files and intelligently map columns to database fields
 */

import { executeAgentTask } from './aiAgentService';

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

    const prompt = `Analyze this CSV file structure and map the columns to database fields for a parts/materials inventory system.

CSV Headers: ${headers.join(', ')}

Sample Data (first ${sampleData.length} rows):
${JSON.stringify(sampleData, null, 2)}

Required database fields:
- name: Part/material name (required)
- partNumber: Part number, SKU, item number, or identifier (optional but recommended)
- category: Category or type of part (optional, default to "Uncategorized")
- description: Description of the part (optional)
- defaultUnit: Unit of measurement (e.g., "each", "ft", "lb", "box") (optional, default to "each")

Your task:
1. Identify which CSV column maps to each database field
2. Consider common variations:
   - Part name: "Name", "Part Name", "Description", "Item", "Product", "Material"
   - Part number: "Item #", "Part #", "Part Number", "SKU", "Item Number", "Product Code", "Model"
   - Category: "Category", "Type", "Class", "Group", "Classification"
   - Description: "Description", "Details", "Notes", "Comments"
   - Unit: "Unit", "Default Unit", "UOM", "Unit of Measure", "Measurement"

3. Return a JSON object with:
   - mappings: Object mapping database field names to CSV column names
   - detectedFormat: Brief description of the detected format (e.g., "Standard parts list", "Vendor catalog")
   - confidence: Confidence level 0-1

Example response:
{
  "mappings": {
    "name": "Name",
    "partNumber": "Item #",
    "category": "Category",
    "description": "Description",
    "defaultUnit": "Default Unit"
  },
  "detectedFormat": "Standard parts list with item numbers",
  "confidence": 0.95
}

Be intelligent about matching - consider synonyms, abbreviations, and common variations.`;

    const response = await executeAgentTask({
      agentId: 'master-ai',
      messages: [
        {
          role: 'system',
          content: 'You are an expert at analyzing CSV file structures and mapping columns to database schemas. Be accurate and consider common variations in column naming.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      responseFormat: 'json_object',
    });

    const analysis = JSON.parse(response) as CSVAnalysisResult;

    // Validate mappings
    if (!analysis.mappings || !analysis.mappings.name) {
      throw new Error('AI analysis failed to identify required "name" column');
    }

    // Ensure confidence is set
    if (analysis.confidence === undefined) {
      analysis.confidence = 0.8; // Default confidence
    }

    // Add sample rows for reference
    analysis.sampleRows = sampleData;

    return analysis;
  } catch (error: any) {
    console.error('Error analyzing CSV structure:', error);
    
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
  const mappings: Record<string, string> = {};
  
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

  // Find unit column
  const unitCandidates = ['unit', 'default unit', 'uom', 'unit of measure', 'measurement'];
  const unitCol = findBestMatch(headers, unitCandidates);
  if (unitCol) {
    mappings.defaultUnit = unitCol;
  }

  return {
    mappings,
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
  const part: Partial<ColumnMapping> = {};

  // Required: name
  if (mappings.name && row[mappings.name]) {
    part.name = String(row[mappings.name]).trim();
  }

  // Optional: partNumber
  if (mappings.partNumber && row[mappings.partNumber]) {
    part.partNumber = String(row[mappings.partNumber]).trim();
  }

  // Optional: category
  if (mappings.category && row[mappings.category]) {
    part.category = String(row[mappings.category]).trim();
  } else {
    part.category = 'Uncategorized';
  }

  // Optional: description
  if (mappings.description && row[mappings.description]) {
    part.description = String(row[mappings.description]).trim();
  }

  // Optional: defaultUnit
  if (mappings.defaultUnit && row[mappings.defaultUnit]) {
    part.defaultUnit = String(row[mappings.defaultUnit]).trim().toLowerCase();
  } else {
    part.defaultUnit = 'each';
  }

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

