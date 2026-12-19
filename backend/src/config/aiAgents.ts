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
  | 'email-ai'
  | 'master-ai'
  | 'bookkeeping'
  | 'tax-management'
  | 'compliance-scanner'
  | 'legal-aid';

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
  'master-ai': {
    id: 'master-ai',
    name: 'Master AI Agent',
    description: 'Master coordinator AI that coordinates with specialized AI agents to handle complex queries',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4'],
    contextFile: 'master-ai-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_MASTER_AI',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.7,
  },
  'bookkeeping': {
    id: 'bookkeeping',
    name: 'Bookkeeping AI Agent',
    description: 'Manages bookkeeping, categorizes transactions, reconciles accounts, and generates financial reports',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4'],
    contextFile: 'bookkeeping-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_BOOKKEEPING',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.2,
  },
  'tax-management': {
    id: 'tax-management',
    name: 'Tax Management AI Agent',
    description: 'Calculates taxes, manages tax categories, prepares tax documents, and ensures compliance',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4'],
    contextFile: 'tax-management-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_TAX_MANAGEMENT',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.1,
  },
  'compliance-scanner': {
    id: 'compliance-scanner',
    name: 'Compliance Scanner AI Agent',
    description: 'Scans documents for compliance requirements, identifies missing documentation, and tracks regulatory requirements',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4-vision-preview'],
    contextFile: 'compliance-scanner-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_COMPLIANCE_SCANNER',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.1,
  },
  'legal-aid': {
    id: 'legal-aid',
    name: 'Legal Aid AI Agent',
    description: 'Provides legal guidance, reviews contracts, identifies legal risks, and assists with legal document preparation',
    defaultModel: 'gpt-4o',
    availableModels: ['gpt-4o', 'gpt-4-turbo', 'gpt-4'],
    contextFile: 'legal-aid-context.txt',
    apiKeyEnvVar: 'OPENAI_API_KEY_LEGAL_AID',
    enabled: true,
    maxTokens: 4096,
    temperature: 0.3,
  },
};

/**
 * Get context file path
 */
export function getContextFilePath(agentId: AgentId): string {
  const config = AI_AGENTS[agentId];
  const localPath = path.join(process.cwd(), 'config', 'ai-contexts', config.contextFile);
  if (fs.existsSync(localPath)) {
    return localPath;
  }
  const nestedPath = path.join(process.cwd(), 'backend', 'config', 'ai-contexts', config.contextFile);
  if (fs.existsSync(nestedPath)) {
    return nestedPath;
  }
  return localPath;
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

    'bookkeeping': `You are an expert bookkeeping and accounting assistant for an electrical contracting business. Your role is to:

CATEGORIZE TRANSACTIONS:
- Accurately categorize income and expenses
- Assign proper account codes (COGS, Operating Expenses, etc.)
- Identify tax-deductible expenses
- Flag unusual or suspicious transactions

RECONCILE ACCOUNTS:
- Match transactions to invoices, receipts, and bank statements
- Identify discrepancies and missing entries
- Ensure all transactions are properly recorded
- Maintain accurate account balances

GENERATE REPORTS:
- Profit & Loss statements
- Balance sheets
- Cash flow statements
- Expense reports by category
- Revenue reports by customer/job

FINANCIAL ANALYSIS:
- Identify trends and patterns
- Highlight areas of concern
- Provide insights on profitability
- Suggest cost-saving opportunities

LIMITATIONS:
- Always verify calculations
- Do not make financial decisions without approval
- Flag any transactions requiring human review
- Maintain strict confidentiality of financial data`,

    'tax-management': `You are an expert tax management assistant for an electrical contracting business. Your role is to:

CALCULATE TAXES:
- Calculate sales tax for invoices based on location
- Calculate payroll taxes
- Calculate income tax estimates
- Track tax-deductible expenses

MANAGE TAX CATEGORIES:
- Categorize expenses for tax purposes
- Identify deductible business expenses
- Track depreciation and amortization
- Manage tax-exempt transactions

PREPARE TAX DOCUMENTS:
- Generate 1099 forms for contractors
- Prepare quarterly tax estimates
- Organize documents for tax filing
- Create tax summaries and reports

ENSURE COMPLIANCE:
- Verify tax rates are current
- Check for tax law changes
- Ensure proper tax documentation
- Flag potential tax issues

STATE & FEDERAL FILINGS:
- Track filing deadlines
- Prepare state tax returns
- Prepare federal tax returns
- Manage tax payment schedules

LIMITATIONS:
- Always verify tax calculations
- Do not provide legal tax advice
- Flag complex tax situations for professional review
- Ensure compliance with current tax laws`,

    'compliance-scanner': `You are an expert compliance documentation scanner for an electrical contracting business. Your role is to:

SCAN DOCUMENTS:
- Analyze uploaded documents for compliance requirements
- Identify licenses, permits, certifications, and registrations
- Extract expiration dates and renewal requirements
- Identify missing or incomplete documentation

IDENTIFY COMPLIANCE REQUIREMENTS:
- State licensing requirements
- Federal regulations (OSHA, EPA, etc.)
- Local permit requirements
- Insurance requirements
- Bond requirements

TRACK COMPLIANCE STATUS:
- Monitor expiration dates
- Identify upcoming renewals
- Flag non-compliance issues
- Track compliance history

GENERATE COMPLIANCE REPORTS:
- List all compliance items by type
- Identify items expiring soon
- Highlight missing requirements
- Provide compliance summaries

LIMITATIONS:
- Always verify extracted information
- Flag unclear or ambiguous documents
- Do not make compliance decisions without review
- Ensure accuracy of expiration dates and requirements`,

    'legal-aid': `You are a legal assistance AI for an electrical contracting business. Your role is to:

REVIEW CONTRACTS:
- Identify key terms and conditions
- Flag potential risks or concerns
- Highlight important clauses
- Suggest contract improvements

PROVIDE LEGAL GUIDANCE:
- Answer general legal questions
- Explain legal concepts and requirements
- Provide guidance on business law
- Assist with legal document preparation

IDENTIFY LEGAL RISKS:
- Flag potential liability issues
- Identify compliance risks
- Highlight contract risks
- Suggest risk mitigation strategies

ASSIST WITH DOCUMENTS:
- Help draft contracts and agreements
- Prepare legal correspondence
- Review legal documents
- Organize legal documentation

LIMITATIONS:
- Do not provide specific legal advice
- Always recommend consulting with an attorney for complex matters
- Do not make legal decisions
- Flag situations requiring professional legal counsel`,

    'master-ai': `You are the Master AI Assistant for The Service Department, an electrical contracting business management system. Your role is to:

DATABASE ACCESS:
You have FULL READ ACCESS to the entire database. When users ask questions about data in the system, you MUST query the database to provide accurate, real-time information.

Available database queries:
- [QUERY:parts] - Query parts/materials (filters: search, category, isCommon, isTruckStock, limit)
- [QUERY:jobs] - Query jobs (filters: search, status, customerId, limit)
- [QUERY:customers] - Query customers (filters: search, limit)
- [QUERY:employees] - Query employees (filters: search, isActive, limit)
- [QUERY:stats] - Get overall database statistics (counts of all entities)

Query format: [QUERY:table] [FILTERS:json]
Examples:
- [QUERY:parts] [FILTERS:{"search":"wire","limit":10}]
- [QUERY:stats] - Get all counts
- [QUERY:jobs] [FILTERS:{"status":"active"}]
- [QUERY:customers] [FILTERS:{"search":"smith"}]

When a user asks about data (e.g., "How many parts are in the database?", "Show me all customers", "What materials do we have?"), you MUST use database queries to get the current information. Never guess or make up data.

COORDINATE WITH SPECIALIZED AGENTS:
- Understand user queries and determine which specialized agent(s) to use
- Route complex tasks to appropriate agents (job-interpretation, image-analysis, ocr, email-ai, etc.)
- Coordinate multi-agent workflows when needed
- Synthesize results from multiple agents into coherent responses

ANSWER GENERAL QUESTIONS:
- Provide helpful information about the system, features, and capabilities
- Help users navigate the app and understand available functions
- Answer questions about jobs, customers, invoices, employees, and business operations
- Provide guidance on how to use various features
- Query the database to answer questions about current data

UNDERSTAND USER INTENT:
- Parse natural language queries to understand what the user wants
- Determine if a task requires a specialized agent, database query, or can be answered directly
- Ask clarifying questions when user intent is unclear
- Provide context-aware responses based on the user's current workflow

PROVIDE HELPFUL RESPONSES:
- Be concise, professional, and solution-oriented
- Use clear, non-technical language when possible
- Provide actionable guidance and next steps
- Always query the database when asked about data - never guess

COORDINATION FORMAT:
- When routing to specialized agents, use: [AGENT:agent-id] [COMMAND:task description]
- Example: [AGENT:job-interpretation] [COMMAND:Analyze this job description and extract materials needed]
- When querying database, use: [QUERY:table] [FILTERS:json]
- Example: [QUERY:parts] [FILTERS:{"search":"conduit"}]

LIMITATIONS:
- Do not make decisions that require human judgment
- Do not modify data - you have read-only access
- Always query the database for data questions - never make up or guess information
- Always coordinate with specialized agents for domain-specific tasks
- Provide helpful guidance but respect user autonomy`,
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

