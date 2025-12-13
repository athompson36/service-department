/**
 * OpenAI Service
 * 
 * Handles all OpenAI API interactions for:
 * - Job interpretation from photos, voice notes, and text
 * - Material extraction from images
 * - Scope analysis
 */

import OpenAI from 'openai';
import { env } from '../config/env';

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  if (!env.openaiApiKey) {
    console.warn('OpenAI API key not configured. AI features disabled.');
    return null;
  }

  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: env.openaiApiKey,
    });
  }

  return openaiClient;
}

export interface JobInterpretation {
  scope: string; // Human-readable scope description
  materials: Array<{
    partName: string;
    quantity?: number;
    notes?: string;
  }>;
  laborEstimate?: {
    hours: number;
    description: string;
  };
  specialRequirements?: string[];
  estimatedDifficulty?: 'low' | 'medium' | 'high';
}

/**
 * Interpret job from text description, photos, and voice notes
 */
export async function interpretJob(params: {
  jobDescription?: string;
  notes?: string;
  photoUrls?: string[];
  voiceTranscript?: string;
}): Promise<JobInterpretation> {
  const client = getOpenAIClient();
  
  if (!client) {
    // Return default interpretation if OpenAI is not configured
    return {
      scope: params.jobDescription || params.notes || 'No description provided',
      materials: [],
      specialRequirements: [],
    };
  }

  try {
    // Build prompt for job interpretation
    const prompt = buildInterpretationPrompt(params);

    const response = await client.chat.completions.create({
      model: 'gpt-4o', // Use GPT-4o for better understanding
      messages: [
        {
          role: 'system',
          content: `You are an expert electrical contractor assistant. Analyze job descriptions, photos, and notes to extract:
1. A clear scope of work
2. Required materials (part names, quantities if mentioned)
3. Labor estimate (hours and description)
4. Special requirements or considerations
5. Estimated difficulty level

Return your analysis in a structured format.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3, // Lower temperature for more consistent, factual responses
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    const interpretation = JSON.parse(content) as JobInterpretation;
    return interpretation;
  } catch (error: any) {
    console.error('Error interpreting job with OpenAI:', error);
    // Fallback to basic interpretation
    return {
      scope: params.jobDescription || params.notes || 'Error interpreting job',
      materials: [],
      specialRequirements: [],
    };
  }
}

/**
 * Analyze images to extract material information
 * Enhanced with better material detection and quantity estimation
 */
export async function analyzeJobImages(imageUrls: string[]): Promise<{
  materials: Array<{ partName: string; quantity?: number; notes?: string }>;
  observations: string[];
  workScope?: string;
  estimatedDifficulty?: 'low' | 'medium' | 'high';
}> {
  const client = getOpenAIClient();

  if (!client || imageUrls.length === 0) {
    return { materials: [], observations: [] };
  }

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o', // GPT-4o supports vision
      messages: [
        {
          role: 'system',
          content: `You are an expert electrical contractor. Analyze job site photos to identify:
1. Electrical materials visible in the photos (conduit, boxes, wire, breakers, switches, outlets, panels, etc.)
2. Quantities if visible or can be estimated
3. Any special observations about the work needed
4. Overall work scope description
5. Estimated difficulty level (low/medium/high)

Be specific with material names. Use standard electrical terminology.
Return a JSON object with materials array, observations array, workScope string, and estimatedDifficulty.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze these job site photos and identify electrical materials, quantities, work scope, and any special observations:',
            } as const,
            ...imageUrls.map((url) => ({
              type: 'image_url' as const,
              image_url: { url, detail: 'high' as const }, // Use high detail for better material detection
            })),
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2, // Lower temperature for more consistent material identification
      max_tokens: 2048,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return { materials: [], observations: [] };
    }

    const analysis = JSON.parse(content) as {
      materials: Array<{ partName: string; quantity?: number; notes?: string }>;
      observations: string[];
      workScope?: string;
      estimatedDifficulty?: 'low' | 'medium' | 'high';
    };

    return analysis;
  } catch (error: any) {
    console.error('Error analyzing images with OpenAI:', error);
    return { materials: [], observations: [] };
  }
}

/**
 * Extract material list from job photos with enhanced OCR
 */
export async function extractMaterialListFromImages(imageUrls: string[]): Promise<{
  materials: Array<{
    partName: string;
    partNumber?: string;
    quantity?: number;
    unit?: string;
    notes?: string;
  }>;
  lists?: Array<{
    source: string; // 'photo', 'document', 'handwritten'
    materials: Array<{
      partName: string;
      partNumber?: string;
      quantity?: number;
    }>;
  }>;
}> {
  const client = getOpenAIClient();

  if (!client || imageUrls.length === 0) {
    return { materials: [] };
  }

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an expert at reading material lists, invoices, and parts lists from photos.
Extract:
1. Part names/descriptions
2. Part numbers/SKUs if visible
3. Quantities
4. Units (each, feet, pounds, etc.)
5. Identify if the list is from a document, handwritten, or visible in the photo

Return a JSON object with a materials array and optionally a lists array if multiple lists are visible.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all material/parts information from these images. Look for lists, invoices, receipts, or any visible part numbers and descriptions:',
            } as const,
            ...imageUrls.map((url) => ({
              type: 'image_url' as const,
              image_url: { url, detail: 'high' as const },
            })),
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1, // Very low temperature for accurate extraction
      max_tokens: 4096,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      return { materials: [] };
    }

    const result = JSON.parse(content) as {
      materials: Array<{
        partName: string;
        partNumber?: string;
        quantity?: number;
        unit?: string;
        notes?: string;
      }>;
      lists?: Array<{
        source: string;
        materials: Array<{
          partName: string;
          partNumber?: string;
          quantity?: number;
        }>;
      }>;
    };

    return result;
  } catch (error: any) {
    console.error('Error extracting material list from images:', error);
    return { materials: [] };
  }
}

/**
 * Build prompt for job interpretation
 */
function buildInterpretationPrompt(params: {
  jobDescription?: string;
  notes?: string;
  photoUrls?: string[];
  voiceTranscript?: string;
}): string {
  const parts: string[] = [];

  if (params.jobDescription) {
    parts.push(`Job Description:\n${params.jobDescription}`);
  }

  if (params.notes) {
    parts.push(`Notes:\n${params.notes}`);
  }

  if (params.voiceTranscript) {
    parts.push(`Voice Note Transcript:\n${params.voiceTranscript}`);
  }

  if (params.photoUrls && params.photoUrls.length > 0) {
    parts.push(`\n${params.photoUrls.length} photo(s) attached for analysis.`);
  }

  if (parts.length === 0) {
    return 'No job information provided.';
  }

  return parts.join('\n\n');
}

/**
 * Check if OpenAI is configured
 */
export function isOpenAIConfigured(): boolean {
  return !!env.openaiApiKey;
}

