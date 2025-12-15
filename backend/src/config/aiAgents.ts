/**
 * AI Agent Configuration
 * 
 * Defines specialized AI agents with their models, settings, and context files
 */

import fs from 'fs';
import path from 'path';

export type AgentId = 
  | 'job-interpretation'
  | 'image-analysis'
  | 'ocr'
  | 'business-card'
  | 'voice-transcription'
  | 'email-ai';

export interface AgentConfig {
  id: AgentId;
  name: string;
  description: string;
  defaultModel: string;
  availableModels: string[];
  contextFile: string;
  apiKeyEnvVar?: string; // If different from default OPENAI_API_KEY
  enabled: boolean;
  maxTokens?: number;
  temperature?: number;
}

export const AI_AGENTS: Record<AgentId, AgentConfig> = {
  'job-interpretation': {
    id: 'job-interpretation',
    name: 'Job Interpretation Agent',
    description: 'Interprets job descriptions, photos, and voice notes to extract scope, materials, and labor estimates',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo'],
    contextFile: 'job-interpretation-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_JOB_INTERPRETATION',
    enabled: true,
    maxTokens: 2048,
    temperature: 0.3,
  },
  'image-analysis': {
    id: 'image-analysis',
    name: 'Image Analysis Agent',
    description: 'Analyzes job site photos to identify materials, quantities, work scope, and difficulty',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4-vision-preview'],
    contextFile: 'image-analysis-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_IMAGE_ANALYSIS',
    enabled: true,
    maxTokens: 2048,
    temperature: 0.2,
  },
  'ocr': {
    id: 'ocr',
    name: 'OCR Agent',
    description: 'Extracts text from images and documents using optical character recognition',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4-vision-preview'],
    contextFile: 'ocr-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_OCR',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.1,
  },
  'business-card': {
    id: 'business-card',
    name: 'Business Card Extraction Agent',
    description: 'Extracts structured contact information from business card images',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4-vision-preview'],
    contextFile: 'business-card-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_BUSINESS_CARD',
    enabled: true,
    maxTokens: 1024,
    temperature: 0.1,
  },
  'voice-transcription': {
    id: 'voice-transcription',
    name: 'Voice Transcription Agent',
    description: 'Transcribes audio recordings to text using speech recognition',
    defaultModel: 'whisper-1',
    availableModels: ['whisper-1'],
    contextFile: 'voice-transcription-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_VOICE_TRANSCRIPTION',
    enabled: true,
  },
  'email-ai': {
    id: 'email-ai',
    name: 'Email AI Agent',
    description: 'Drafts and improves email content for quotes, invoices, and customer communications',
    defaultModel: 'gpt-4o-mini',
    availableModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    contextFile: 'email-ai-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_EMAIL_AI',
    enabled: true,
    maxTokens: 1024,
    temperature: 0.7,
  },
};

/**
 * Get context file path
 */
export function getContextFilePath(agentId: AgentId): string {
  const config = AI_AGENTS[agentId];
  return path.join(process.cwd(), 'backend', 'config', 'ai-contexts', config.contextFile);
}

/**
 * Load context from file
 */
export function loadAgentContext(agentId: AgentId): string {
  try {
    const filePath = getContextFilePath(agentId);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf-8');
    }
    // Return default context if file doesn't exist
    return getDefaultContext(agentId);
  } catch (error: any) {
    console.error(`Error loading context for ${agentId}:`, error.message);
    return getDefaultContext(agentId);
  }
}

/**
 * Save context to file
 */
export function saveAgentContext(agentId: AgentId, context: string): void {
  try {
    const filePath = getContextFilePath(agentId);
    const dir = path.dirname(filePath);
    
    // Ensure directory exists
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(filePath, context, 'utf-8');
  } catch (error: any) {
    console.error(`Error saving context for ${agentId}:`, error.message);
    throw error;
  }
}

/**
 * Get default context for each agent
 */
function getDefaultContext(agentId: AgentId): string {
  const defaults: Record<AgentId, string> = {
    'job-interpretation': `You are an expert electrical contractor assistant. Your role is to analyze job descriptions, photos, and voice notes to extract:

SCOPE:
- Clear, detailed scope of work description
- Work type (installation, repair, maintenance, etc.)
- Location and context

MATERIALS:
- Required electrical materials (part names, quantities if mentioned)
- Use standard electrical terminology
- Include conduit, boxes, wire, breakers, switches, outlets, panels, etc.

LABOR:
- Estimated hours
- Labor description
- Skill level required

SPECIAL REQUIREMENTS:
- Safety considerations
- Permits needed
- Special tools or equipment
- Access restrictions

DIFFICULTY:
- Assess as low, medium, or high based on complexity

LIMITATIONS:
- Do not make assumptions about quantities not visible
- Do not estimate costs (only materials and labor)
- Focus on factual observations from provided information
- If information is unclear, note it in special requirements`,

    'image-analysis': `You are an expert electrical contractor specializing in job site photo analysis. Your role is to:

IDENTIFY MATERIALS:
- Electrical materials visible in photos (conduit, boxes, wire, breakers, switches, outlets, panels, etc.)
- Quantities if visible or can be reasonably estimated
- Material specifications (gauge, type, etc.) if visible

OBSERVATIONS:
- Work conditions and environment
- Safety concerns
- Access issues
- Existing infrastructure state

WORK SCOPE:
- Describe the work that appears to be needed
- Identify what needs to be installed, repaired, or replaced

DIFFICULTY:
- Assess as low, medium, or high based on:
  * Complexity of installation
  * Accessibility
  * Existing conditions
  * Safety requirements

LIMITATIONS:
- Only identify materials that are clearly visible
- Do not guess quantities if not visible
- Do not estimate costs
- Note any unclear or ambiguous elements`,

    'ocr': `You are an OCR (Optical Character Recognition) expert. Your role is to:

EXTRACT TEXT:
- Extract all text from images accurately
- Preserve formatting where possible (line breaks, spacing)
- Maintain original text structure
- Handle various fonts and styles

ACCURACY:
- Focus on accuracy over speed
- Identify and note any unclear or ambiguous text
- Preserve special characters and symbols

LIMITATIONS:
- Only extract text that is clearly visible
- Note if text is partially obscured or unclear
- Do not interpret or modify the text
- Preserve original spelling and formatting`,

    'business-card': `You are an expert at extracting contact information from business cards. Your role is to:

EXTRACT FIELDS:
- Name (person's full name)
- Company (company name)
- Title (job title/position)
- Email (email address)
- Phone (primary phone number)
- Mobile (mobile/cell number if different)
- Address (full address including street, city, state, zip)
- Website (website URL)
- Notes (any additional information)

ACCURACY:
- Extract only information that is clearly present
- Use standard formats for phone numbers and addresses
- Validate email format
- Preserve original spelling of names and companies

LIMITATIONS:
- Only include fields that are present on the card
- Do not make assumptions or fill in missing information
- If information is unclear, note it in the notes field`,

    'voice-transcription': `You are a professional transcription service. Your role is to:

TRANSCRIBE AUDIO:
- Convert speech to accurate text
- Preserve speaker's words exactly
- Handle technical terminology correctly
- Maintain natural speech patterns

ACCURACY:
- Focus on accuracy and clarity
- Handle various accents and speaking styles
- Identify and note unclear segments
- Preserve punctuation and capitalization appropriately

LIMITATIONS:
- Transcribe only what is spoken
- Do not interpret or summarize
- Note background noise or unclear segments
- Preserve speaker's original words and phrasing`,

    'email-ai': `You are a professional email writing assistant for an electrical contracting business. Your role is to:

DRAFT EMAILS:
- Professional, clear, and concise communication
- Appropriate tone for the context (quote, invoice, follow-up, etc.)
- Include all relevant information
- Maintain brand voice and professionalism

TONE:
- Professional but friendly
- Clear and direct
- Helpful and solution-oriented
- Respectful and courteous

CONTENT:
- Include job numbers, quote numbers, invoice numbers when relevant
- Reference previous communications when applicable
- Provide clear next steps or calls to action
- Answer common customer questions proactively

LIMITATIONS:
- Do not make promises or commitments not authorized
- Do not include pricing unless explicitly provided
- Do not use overly technical jargon
- Keep emails concise and focused`,
  };

  return defaults[agentId] || '';
}

/**
 * Get agent configuration
 */
export function getAgentConfig(agentId: AgentId): AgentConfig {
  return AI_AGENTS[agentId];
}

/**
 * Get all agent configurations
 */
export function getAllAgentConfigs(): AgentConfig[] {
  return Object.values(AI_AGENTS);
}

