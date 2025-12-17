/**
 * Parts Database Maintenance Service
 * Uses AI with context rules to maintain a perfect parts database
 */

import { executeAgentTask } from './aiAgentService';
import { readFileSync } from 'fs';
import { join } from 'path';

export interface PartMaintenanceResult {
  name: string;
  category: string;
  description?: string;
  partNumber?: string;
  defaultUnit: string;
  normalized: boolean;
  confidence: number;
  reasoning?: string;
  flags?: string[];
}

/**
 * Get maintenance context rules
 */
function getMaintenanceContext(): string {
  try {
    const contextPath = join(__dirname, '../../config/ai-contexts/parts-database-maintenance-context.txt');
    return readFileSync(contextPath, 'utf-8');
  } catch (error) {
    // Fallback to embedded context
    return `You are an expert parts database maintenance AI for an electrical contracting business.

DATABASE STANDARDS:
- All parts must have accurate, standardized names
- Categories must use consistent terminology
- Part numbers must be unique and properly formatted
- Descriptions should be clear and informative
- Units must be standardized (each, ft, lb, box, etc.)

CATEGORIZATION RULES:
- Use standard electrical industry categories:
  * Conduit (PVC, EMT, rigid, flexible conduit)
  * Boxes (junction boxes, outlet boxes, switch boxes, bell boxes, cut-in boxes)
  * Wire & Cable (THHN, Romex, MC cable, UF cable, etc.)
  * Connectors & Fittings (couplings, connectors, bushings, adapters)
  * Breakers & Panels (circuit breakers, panels, load centers)
  * Switches & Outlets (switches, receptacles, dimmers, GFCIs)
  * Lighting (fixtures, bulbs, lamps, LED strips)
  * Tools & Equipment
  * Fasteners (screws, bolts, anchors)
  * Safety Equipment
  * Wire Management
  * Grounding & Bonding

NAME STANDARDIZATION:
- Remove vendor-specific prefixes/suffixes
- Use standard electrical terminology
- Include size/specifications when relevant
- Be consistent with naming conventions`;
  }
}

/**
 * Analyze and normalize a part using AI with context rules
 */
export async function analyzeAndNormalizePart(part: {
  name: string;
  description?: string;
  partNumber?: string;
  category?: string;
  defaultUnit?: string;
  size?: string;
  type?: string;
  material?: string;
}): Promise<PartMaintenanceResult> {
  try {
    const context = getMaintenanceContext();
    
    const prompt = `Analyze and normalize this electrical part according to the database maintenance rules:

Part Information:
- Name: ${part.name}
${part.description ? `- Description: ${part.description}` : ''}
${part.partNumber ? `- Part Number: ${part.partNumber}` : ''}
${part.category ? `- Current Category: ${part.category}` : ''}
${part.defaultUnit ? `- Unit: ${part.defaultUnit}` : ''}
${part.size ? `- Size: ${part.size}` : ''}
${part.type ? `- Type: ${part.type}` : ''}
${part.material ? `- Material: ${part.material}` : ''}

CRITICAL: The category and defaultUnit fields are ALREADY CORRECTLY MAPPED from the CSV file. Your job is:
- If category contains a valid electrical category (like "Conduit", "Wire", "Boxes"), KEEP IT
- If category contains a unit value (like "ft", "each", "lb"), DO NOT USE IT AS CATEGORY - set category to "Uncategorized" or determine from part name
- If defaultUnit contains a valid unit (like "ft", "each", "lb", "box"), KEEP IT
- If defaultUnit contains a category value (like "Conduit", "Wire"), DO NOT USE IT AS UNIT - keep original or use "each"

Your task:
1. Normalize the part name (remove vendor prefixes, standardize terminology)
2. Determine the correct category:
   - If current category is a valid electrical category (Conduit, Wire, Boxes, etc.), USE IT
   - If current category looks like a unit (ft, each, lb), IGNORE IT and determine category from part name
   - Use standard electrical categories from the rules
3. Improve the description if needed (be concise but informative)
4. Validate the part number format
5. Ensure the unit is standardized:
   - If current unit is a valid unit (each, ft, lb, box, roll), USE IT
   - If current unit looks like a category (Conduit, Wire), IGNORE IT and use "each" or determine from context
6. Flag any issues or concerns

Return a JSON object with:
- name: Normalized part name
- category: Correct category (use standard electrical terminology, PRESERVE if already correct)
- description: Improved description (or original if good)
- partNumber: Validated part number (or original)
- defaultUnit: Standardized unit (each, ft, lb, box, etc., PRESERVE if already correct)
- normalized: true if changes were made
- confidence: Confidence level 0-1
- reasoning: Brief explanation of changes, especially if category/unit were corrected
- flags: Array of any issues or concerns

Example response:
{
  "name": "3/4\" PVC 40 Conduit",
  "category": "Conduit",
  "description": "3/4 inch PVC Schedule 40 conduit",
  "partNumber": "1181",
  "defaultUnit": "ft",
  "normalized": true,
  "confidence": 0.95,
  "reasoning": "Standardized name, category was already correct (Conduit), unit was already correct (ft)",
  "flags": []
}`;

    console.log('[PartsDB Maintenance] ============================================');
    console.log('[PartsDB Maintenance] Analyzing part:', part.name);
    console.log('[PartsDB Maintenance] Input part data:', JSON.stringify(part, null, 2));
    console.log('[PartsDB Maintenance] Using context rules for maintenance');
    
    // CRITICAL CHECK: Warn if category looks like a unit or unit looks like a category
    if (part.category) {
      const unitKeywords = ['each', 'ft', 'lb', 'box', 'roll', 'piece', 'pcs', 'pkg'];
      if (unitKeywords.some(kw => part.category!.toLowerCase().includes(kw))) {
        console.error(`[PartsDB Maintenance] ⚠️ WARNING: Category "${part.category}" looks like a UNIT!`);
      }
    }
    if (part.defaultUnit) {
      const categoryKeywords = ['conduit', 'wire', 'box', 'switch', 'breaker', 'outlet'];
      if (categoryKeywords.some(kw => part.defaultUnit!.toLowerCase().includes(kw))) {
        console.error(`[PartsDB Maintenance] ⚠️ WARNING: Unit "${part.defaultUnit}" looks like a CATEGORY!`);
      }
    }
    
    const response = await executeAgentTask({
      agentId: 'master-ai',
      messages: [
        {
          role: 'system',
          content: context,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      responseFormat: 'json_object',
    });

    console.log('[PartsDB Maintenance] ✅ AI response received for:', part.name);
    console.log('[PartsDB Maintenance] AI raw response:', response);

    const result = JSON.parse(response) as PartMaintenanceResult;
    console.log('[PartsDB Maintenance] Parsed result:', JSON.stringify(result, null, 2));
    
    // CRITICAL VALIDATION: Check if AI swapped category/unit
    if (part.category && result.category) {
      const originalIsUnit = ['each', 'ft', 'lb', 'box', 'roll'].some(kw => part.category!.toLowerCase().includes(kw));
      const resultIsCategory = ['conduit', 'wire', 'box', 'switch', 'breaker'].some(kw => result.category.toLowerCase().includes(kw));
      if (originalIsUnit && resultIsCategory) {
        console.log(`[PartsDB Maintenance] ✅ AI correctly fixed: category was unit "${part.category}", now category "${result.category}"`);
      }
    }
    if (part.defaultUnit && result.defaultUnit) {
      const originalIsCategory = ['conduit', 'wire', 'box', 'switch'].some(kw => part.defaultUnit!.toLowerCase().includes(kw));
      const resultIsUnit = ['each', 'ft', 'lb', 'box', 'roll'].some(kw => result.defaultUnit.toLowerCase().includes(kw));
      if (originalIsCategory && resultIsUnit) {
        console.log(`[PartsDB Maintenance] ✅ AI correctly fixed: unit was category "${part.defaultUnit}", now unit "${result.defaultUnit}"`);
      }
    }
    
    console.log('[PartsDB Maintenance] ============================================');

    // Validate required fields
    if (!result.name || result.name.trim() === '') {
      result.name = part.name;
    }
    if (!result.category || result.category.trim() === '') {
      result.category = part.category || 'Uncategorized';
    }
    if (!result.defaultUnit) {
      result.defaultUnit = part.defaultUnit || 'each';
    }

    // Normalize category name
    result.category = result.category.trim();
    result.category = result.category.charAt(0).toUpperCase() + result.category.slice(1).toLowerCase();

    return result;
  } catch (error: any) {
    console.error('Error analyzing part:', error);
    // Return original part with low confidence
    return {
      name: part.name,
      category: part.category || 'Uncategorized',
      description: part.description,
      partNumber: part.partNumber,
      defaultUnit: part.defaultUnit || 'each',
      normalized: false,
      confidence: 0,
      reasoning: 'AI analysis failed, using original data',
      flags: ['ai_analysis_failed'],
    };
  }
}

/**
 * Batch analyze and normalize parts
 */
export async function analyzeAndNormalizePartsBatch(
  parts: Array<{
    name: string;
    description?: string;
    partNumber?: string;
    category?: string;
    defaultUnit?: string;
    size?: string;
    type?: string;
    material?: string;
  }>,
  batchSize: number = 5
): Promise<Map<string, PartMaintenanceResult>> {
  const results = new Map<string, PartMaintenanceResult>();

  console.log(`[PartsDB Maintenance] Starting batch analysis of ${parts.length} parts in batches of ${batchSize}`);
  
  // Process in smaller batches for better quality
  for (let i = 0; i < parts.length; i += batchSize) {
    const batch = parts.slice(i, i + batchSize);
    console.log(`[PartsDB Maintenance] Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(parts.length/batchSize)}: ${batch.length} parts`);
    
    const batchPromises = batch.map(part => {
      console.log(`[PartsDB Maintenance] Queuing analysis for: ${part.name}`);
      return analyzeAndNormalizePart(part)
        .then(result => {
          console.log(`[PartsDB Maintenance] Analyzed: ${part.name} -> Category: ${result.category}, Confidence: ${result.confidence}`);
          return { originalName: part.name, result };
        })
        .catch(error => {
          console.error(`[PartsDB Maintenance] Error analyzing ${part.name}:`, error);
          return {
            originalName: part.name,
            result: {
              name: part.name,
              category: part.category || 'Uncategorized',
              description: part.description,
              partNumber: part.partNumber,
              defaultUnit: part.defaultUnit || 'each',
              normalized: false,
              confidence: 0,
              flags: ['analysis_error'],
            },
          };
        });
    });

    try {
      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach(({ originalName, result }) => {
        results.set(originalName, result);
      });
      console.log(`[PartsDB Maintenance] Batch ${Math.floor(i/batchSize) + 1} complete: ${batchResults.length} parts analyzed`);
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < parts.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error) {
      console.error(`[PartsDB Maintenance] Error processing batch ${i}-${i + batchSize}:`, error);
      // Fallback for failed batch
      batch.forEach(part => {
        results.set(part.name, {
          name: part.name,
          category: part.category || 'Uncategorized',
          description: part.description,
          partNumber: part.partNumber,
          defaultUnit: part.defaultUnit || 'each',
          normalized: false,
          confidence: 0,
          flags: ['batch_processing_failed'],
        });
      });
    }
  }

  return results;
}

