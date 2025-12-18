/**
 * OCR Service
 * 
 * Handles OCR for business cards, documents, and images using OpenAI Vision API
 */

import OpenAI from 'openai';
import { env } from '../config/env';

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  if (!env.openaiApiKey) {
    console.warn('OpenAI API key not configured. OCR features disabled.');
    return null;
  }

  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: env.openaiApiKey,
    });
  }

  return openaiClient;
}

export interface OCRResult {
  text: string;
  structured?: {
    [key: string]: any;
  };
  confidence?: number;
}

export interface BusinessCardData {
  name?: string;
  company?: string;
  title?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  address?: string;
  website?: string;
  notes?: string;
}

/**
 * Extract text from image using OCR
 */
export async function extractTextFromImage(
  imageUrl: string | Buffer,
  options: {
    prompt?: string;
    detail?: 'low' | 'high' | 'auto';
  } = {}
): Promise<OCRResult> {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error('OpenAI API key not configured. Cannot perform OCR.');
  }

  try {
    const imageContent = typeof imageUrl === 'string' 
      ? { type: 'image_url' as const, image_url: { url: imageUrl } }
      : { 
          type: 'image_url' as const, 
          image_url: { 
            url: `data:image/jpeg;base64,${imageUrl.toString('base64')}` 
          } 
        };

    const prompt = options.prompt || 'Extract all text from this image. Return the text exactly as it appears, preserving formatting where possible.';

    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: 'You are an OCR expert. Extract all text from images accurately, preserving formatting and structure.',
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
            },
            imageContent,
          ],
        },
      ],
      max_tokens: 4096,
      temperature: 0.1, // Low temperature for accurate text extraction
    });

    const text = response.choices[0]?.message?.content || '';

    return {
      text,
      confidence: 0.95, // GPT-4o has high accuracy
    };
  } catch (error: any) {
    console.error('Error performing OCR:', error);
    throw new Error(`Failed to extract text from image: ${error.message || error}`);
  }
}

/**
 * Extract business card data from image
 */
export async function extractBusinessCardData(
  imageUrl: string | Buffer
): Promise<BusinessCardData> {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error('OpenAI API key not configured. Cannot extract business card data.');
  }

  try {
    const imageContent = typeof imageUrl === 'string' 
      ? { type: 'image_url' as const, image_url: { url: imageUrl } }
      : { 
          type: 'image_url' as const, 
          image_url: { 
            url: `data:image/jpeg;base64,${imageUrl.toString('base64')}` 
          } 
        };

    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an expert at extracting contact information from business cards. 
Analyze the business card image and extract:
- Name (person's full name)
- Company (company name)
- Title (job title)
- Email (email address)
- Phone (phone number)
- Mobile (mobile/cell number if different from phone)
- Address (full address)
- Website (website URL)
- Notes (any additional information)

Return the data as a JSON object with these fields. Only include fields that are present on the card.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract all contact information from this business card image. Return as JSON.',
            },
            imageContent,
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    const data = JSON.parse(content) as BusinessCardData;
    return data;
  } catch (error: any) {
    console.error('Error extracting business card data:', error);
    throw new Error(`Failed to extract business card data: ${error.message || error}`);
  }
}

/**
 * Extract structured data from document image
 */
export async function extractStructuredDataFromImage(
  imageUrl: string | Buffer,
  structure: {
    fields: Array<{
      name: string;
      description: string;
      type?: 'string' | 'number' | 'date' | 'boolean';
    }>;
  }
): Promise<OCRResult> {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error('OpenAI API key not configured. Cannot extract structured data.');
  }

  try {
    const imageContent = typeof imageUrl === 'string' 
      ? { type: 'image_url' as const, image_url: { url: imageUrl } }
      : { 
          type: 'image_url' as const, 
          image_url: { 
            url: `data:image/jpeg;base64,${imageUrl.toString('base64')}` 
          } 
        };

    const fieldsDescription = structure.fields
      .map(f => `- ${f.name}: ${f.description}${f.type ? ` (${f.type})` : ''}`)
      .join('\n');

    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an expert at extracting structured data from documents. 
Extract the following fields from the document image:
${fieldsDescription}

Return the data as a JSON object with these exact field names.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract the specified fields from this document image. Return as JSON.',
            },
            imageContent,
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    const structured = JSON.parse(content);

    return {
      text: JSON.stringify(structured, null, 2),
      structured,
      confidence: 0.95,
    };
  } catch (error: any) {
    console.error('Error extracting structured data:', error);
    throw new Error(`Failed to extract structured data: ${error.message || error}`);
  }
}

/**
 * Check if OCR is configured
 */
export function isOCRConfigured(): boolean {
  return !!env.openaiApiKey;
}










