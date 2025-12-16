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

Your task:
1. Normalize the part name (remove vendor prefixes, standardize terminology)
2. Determine the correct category using standard electrical categories
3. Improve the description if needed (be concise but informative)
4. Validate the part number format
5. Ensure the unit is standardized
6. Flag any issues or concerns

Return a JSON object with:
- name: Normalized part name
- category: Correct category (use standard electrical terminology)
- description: Improved description (or original if good)
- partNumber: Validated part number (or original)
- defaultUnit: Standardized unit (each, ft, lb, box, etc.)
- normalized: true if changes were made
- confidence: Confidence level 0-1
- reasoning: Brief explanation of changes
- flags: Array of any issues or concerns (e.g., ["duplicate_check_needed", "unclear_category"])

Example response:
{
  "name": "3/4\" PVC 40 Conduit",
  "category": "Conduit",
  "description": "3/4 inch PVC Schedule 40 conduit",
  "partNumber": "1181",
  "defaultUnit": "ft",
  "normalized": true,
  "confidence": 0.95,
  "reasoning": "Standardized name, categorized as Conduit, improved description",
  "flags": []
}`;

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

    const result = JSON.parse(response) as PartMaintenanceResult;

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

  // Process in smaller batches for better quality
  for (let i = 0; i < parts.length; i += batchSize) {
    const batch = parts.slice(i, i + batchSize);
    const batchPromises = batch.map(part => 
      analyzeAndNormalizePart(part).then(result => ({ originalName: part.name, result }))
    );

    try {
      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach(({ originalName, result }) => {
        results.set(originalName, result);
      });
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < parts.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error) {
      console.error(`Error processing batch ${i}-${i + batchSize}:`, error);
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

