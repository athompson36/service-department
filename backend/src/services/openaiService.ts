/**
 * OpenAI Service
 * 
 * Handles all OpenAI API interactions for:
 * - Job interpretation from photos, voice notes, and text
 * - Material extraction from images
 * - Scope analysis
 * 
 * Now uses the centralized AI Agent Service
 */

import { executeAgentTask, isAgentEnabled } from './aiAgentService';
import { loadAgentContext } from '../config/aiAgents';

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
  if (!isAgentEnabled('job-interpretation')) {
    // Return default interpretation if agent is not configured
    return {
      scope: params.jobDescription || params.notes || 'No description provided',
      materials: [],
      specialRequirements: [],
    };
  }

  try {
    // Build prompt for job interpretation
    const prompt = buildInterpretationPrompt(params);

    const content = await executeAgentTask({
      agentId: 'job-interpretation',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      responseFormat: 'json_object',
    });

    const interpretation = JSON.parse(content) as JobInterpretation;
    return interpretation;
  } catch (error: any) {
    console.error('Error interpreting job with AI agent:', error);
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
  if (!isAgentEnabled('image-analysis') || imageUrls.length === 0) {
    return { materials: [], observations: [] };
  }

  try {
    const content = await executeAgentTask({
      agentId: 'image-analysis',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze these job site photos and identify electrical materials, quantities, work scope, and any special observations:',
            },
            ...imageUrls.map((url) => ({
              type: 'image_url' as const,
              image_url: { url, detail: 'high' as const },
            })),
          ],
        },
      ],
      responseFormat: 'json_object',
    });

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
  if (!isAgentEnabled('image-analysis') || imageUrls.length === 0) {
    return { materials: [] };
  }

  try {
    const content = await executeAgentTask({
      agentId: 'image-analysis',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all material/parts information from these images. Look for lists, invoices, receipts, or any visible part numbers and descriptions. Return a JSON object with a materials array and optionally a lists array if multiple lists are visible.',
            },
            ...imageUrls.map((url) => ({
              type: 'image_url' as const,
              image_url: { url, detail: 'high' as const },
            })),
          ],
        },
      ],
      responseFormat: 'json_object',
    });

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
 * @deprecated Use isAgentEnabled('job-interpretation') or isAgentEnabled('image-analysis') instead
 */
export function isOpenAIConfigured(): boolean {
  return isAgentEnabled('job-interpretation') || isAgentEnabled('image-analysis');
}

