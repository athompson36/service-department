/**
 * Category Analysis Service
 * Uses AI to intelligently categorize parts based on their name, description, and other attributes
 */

import { executeAgentTask } from './aiAgentService';

export interface CategorySuggestion {
  category: string;
  confidence: number;
  reasoning?: string;
}

/**
 * Analyze a part and suggest the best category
 */
export async function suggestCategory(part: {
  name: string;
  description?: string;
  partNumber?: string;
  size?: string;
  type?: string;
  material?: string;
}): Promise<CategorySuggestion> {
  try {
    const prompt = `Analyze this electrical part/material and determine the most appropriate category.

Part Information:
- Name: ${part.name}
${part.description ? `- Description: ${part.description}` : ''}
${part.partNumber ? `- Part Number: ${part.partNumber}` : ''}
${part.size ? `- Size: ${part.size}` : ''}
${part.type ? `- Type: ${part.type}` : ''}
${part.material ? `- Material: ${part.material}` : ''}

Common electrical parts categories include:
- Conduit (PVC, EMT, rigid, flexible)
- Boxes (junction boxes, outlet boxes, switch boxes, bell boxes, cut-in boxes)
- Wire & Cable (THHN, Romex, MC cable, etc.)
- Connectors & Fittings (couplings, connectors, bushings, etc.)
- Breakers & Panels (circuit breakers, panels, load centers)
- Switches & Outlets (switches, receptacles, dimmers, GFCIs)
- Lighting (fixtures, bulbs, lamps)
- Tools & Equipment
- Fasteners (screws, bolts, anchors)
- Safety Equipment
- Other specialized categories

Your task:
1. Analyze the part name and description to understand what it is
2. Determine the most appropriate category from the list above, or suggest a new relevant category
3. Provide a confidence score (0-1)
4. Return a JSON object with:
   - category: The suggested category name (use standard electrical terminology)
   - confidence: Confidence level 0-1
   - reasoning: Brief explanation of why this category was chosen

Example response:
{
  "category": "Boxes",
  "confidence": 0.95,
  "reasoning": "This is a junction box based on the name and description"
}

Be specific and use standard electrical industry terminology.`;

    const response = await executeAgentTask({
      agentId: 'master-ai',
      messages: [
        {
          role: 'system',
          content: 'You are an expert electrical contractor with deep knowledge of electrical parts categorization. Analyze parts and suggest the most appropriate category using standard electrical industry terminology.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      responseFormat: 'json_object',
    });

    const suggestion = JSON.parse(response) as CategorySuggestion;

    // Validate and normalize category
    if (!suggestion.category || suggestion.category.trim() === '') {
      suggestion.category = 'Uncategorized';
      suggestion.confidence = 0;
    } else {
      // Normalize category name (capitalize first letter, trim)
      suggestion.category = suggestion.category.trim();
      suggestion.category = suggestion.category.charAt(0).toUpperCase() + suggestion.category.slice(1).toLowerCase();
    }

    return suggestion;
  } catch (error: any) {
    console.error('Error suggesting category:', error);
    // Fallback to basic heuristics
    return fallbackCategory(part);
  }
}

/**
 * Batch analyze multiple parts and suggest categories
 */
export async function suggestCategoriesBatch(
  parts: Array<{
    name: string;
    description?: string;
    partNumber?: string;
    size?: string;
    type?: string;
    material?: string;
  }>,
  batchSize: number = 10
): Promise<Map<string, CategorySuggestion>> {
  const suggestions = new Map<string, CategorySuggestion>();

  // Process in batches to avoid overwhelming the AI
  for (let i = 0; i < parts.length; i += batchSize) {
    const batch = parts.slice(i, i + batchSize);
    const batchPromises = batch.map(part => 
      suggestCategory(part).then(suggestion => ({ part, suggestion }))
    );

    try {
      const results = await Promise.all(batchPromises);
      results.forEach(({ part, suggestion }) => {
        suggestions.set(part.name, suggestion);
      });
    } catch (error) {
      console.error(`Error processing batch ${i}-${i + batchSize}:`, error);
      // Fallback for failed batch
      batch.forEach(part => {
        suggestions.set(part.name, fallbackCategory(part));
      });
    }
  }

  return suggestions;
}

/**
 * Fallback category determination using heuristics
 */
function fallbackCategory(part: {
  name: string;
  description?: string;
  partNumber?: string;
  size?: string;
  type?: string;
  material?: string;
}): CategorySuggestion {
  const nameLower = part.name.toLowerCase();
  const descLower = (part.description || '').toLowerCase();

  // Simple keyword-based categorization
  if (nameLower.includes('box') || descLower.includes('box')) {
    return { category: 'Boxes', confidence: 0.7 };
  }
  if (nameLower.includes('conduit') || descLower.includes('conduit')) {
    return { category: 'Conduit', confidence: 0.8 };
  }
  if (nameLower.includes('wire') || nameLower.includes('cable') || descLower.includes('wire') || descLower.includes('cable')) {
    return { category: 'Wire & Cable', confidence: 0.8 };
  }
  if (nameLower.includes('connector') || nameLower.includes('coupling') || nameLower.includes('fitting')) {
    return { category: 'Connectors & Fittings', confidence: 0.7 };
  }
  if (nameLower.includes('breaker') || nameLower.includes('panel') || nameLower.includes('load center')) {
    return { category: 'Breakers & Panels', confidence: 0.8 };
  }
  if (nameLower.includes('switch') || nameLower.includes('outlet') || nameLower.includes('receptacle') || nameLower.includes('dimmer')) {
    return { category: 'Switches & Outlets', confidence: 0.8 };
  }
  if (nameLower.includes('light') || nameLower.includes('fixture') || nameLower.includes('lamp') || nameLower.includes('bulb')) {
    return { category: 'Lighting', confidence: 0.7 };
  }
  if (nameLower.includes('screw') || nameLower.includes('bolt') || nameLower.includes('anchor') || nameLower.includes('fastener')) {
    return { category: 'Fasteners', confidence: 0.7 };
  }

  return { category: 'Uncategorized', confidence: 0.3 };
}

