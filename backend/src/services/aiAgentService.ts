/**
 * AI Agent Service
 * 
 * Centralized service for managing AI agents with configurable models and contexts
 */

import OpenAI from 'openai';
import { AgentId, getAgentConfig, loadAgentContext, AI_AGENTS } from '../config/aiAgents';
import { env } from '../config/env';

// Store for OpenAI clients (one per API key)
const clients = new Map<string, OpenAI>();

/**
 * Get OpenAI client for a specific API key
 */
function getOpenAIClient(apiKey?: string): OpenAI | null {
  const key = apiKey || env.openaiApiKey;
  
  if (!key) {
    return null;
  }

  if (!clients.has(key)) {
    clients.set(key, new OpenAI({ apiKey: key }));
  }

  return clients.get(key)!;
}

/**
 * Get API key for an agent (supports per-agent API keys)
 */
export function getAgentApiKey(agentId: AgentId): string | undefined {
  const config = getAgentConfig(agentId);
  
  // Check for agent-specific API key from env config
  if (config.apiKeyEnvVar) {
    // Map env var name to env object property (e.g., OPENAI_API_KEY_JOB_INTERPRETATION -> openaiApiKeyJobInterpretation)
    const envVarSuffix = config.apiKeyEnvVar.replace('OPENAI_API_KEY_', '');
    const envKey = 'openaiApiKey' + envVarSuffix
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
    
    // Try env object first, then process.env
    const agentKey = (env as any)[envKey] || process.env[config.apiKeyEnvVar];
    if (agentKey) {
      return agentKey;
    }
  }
  
  // Fall back to default OpenAI API key
  return env.openaiApiKey || undefined;
}

/**
 * Execute an AI agent task
 */
export interface AgentTaskOptions {
  agentId: AgentId;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string | Array<{ type: 'text' | 'image_url'; text?: string; image_url?: { url: string; detail?: 'low' | 'high' | 'auto' } }>;
  }>;
  customModel?: string;
  customTemperature?: number;
  customMaxTokens?: number;
  responseFormat?: 'json_object' | 'text';
  apiKey?: string;
}

export async function executeAgentTask(options: AgentTaskOptions): Promise<string> {
  const config = getAgentConfig(options.agentId);
  
  if (!config.enabled) {
    throw new Error(`Agent ${config.name} is disabled`);
  }

  const apiKey = options.apiKey || getAgentApiKey(options.agentId);
  const client = getOpenAIClient(apiKey || undefined);
  
  if (!client) {
    throw new Error(`OpenAI API key not configured for agent ${config.name}`);
  }

  // Load agent context
  const context = loadAgentContext(options.agentId);
  
  // Build messages with context
  const systemMessage = {
    role: 'system' as const,
    content: context,
  };

  const messages = [systemMessage, ...options.messages];

  // Get model and parameters
  const model = options.customModel || config.defaultModel;
  const temperature = options.customTemperature ?? config.temperature ?? 0.7;
  const maxTokens = options.customMaxTokens ?? config.maxTokens;

  // Handle whisper-1 (audio transcription) model separately
  if (model === 'whisper-1') {
    throw new Error('whisper-1 is an audio transcription model. Use the voice transcription service directly with audio files, not through the chat completions endpoint.');
  }

  try {
    const response = await client.chat.completions.create({
      model,
      messages: messages as any, // Type assertion needed for complex content types (image_url, etc.)
      temperature,
      max_tokens: maxTokens,
      response_format: options.responseFormat ? { type: options.responseFormat } : undefined,
      stream: false, // Non-streaming for regular execution
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response from AI agent');
    }

    return content;
  } catch (error: any) {
    console.error(`Error executing agent ${options.agentId}:`, error.message);
    throw error;
  }
}

/**
 * Execute an AI agent task with streaming
 * Returns an async generator that yields chunks of the response
 */
export async function* executeAgentTaskStream(options: AgentTaskOptions): AsyncGenerator<string, void, unknown> {
  const config = getAgentConfig(options.agentId);
  
  if (!config.enabled) {
    throw new Error(`Agent ${config.name} is disabled`);
  }

  const apiKey = options.apiKey || getAgentApiKey(options.agentId);
  const client = getOpenAIClient(apiKey || undefined);
  
  if (!client) {
    throw new Error(`OpenAI API key not configured for agent ${config.name}`);
  }

  // Load agent context
  const context = loadAgentContext(options.agentId);
  
  // Build messages with context
  const systemMessage = {
    role: 'system' as const,
    content: context,
  };

  const messages = [systemMessage, ...options.messages];

  // Get model and parameters
  const model = options.customModel || config.defaultModel;
  const temperature = options.customTemperature ?? config.temperature ?? 0.7;
  const maxTokens = options.customMaxTokens ?? config.maxTokens;

  // Handle whisper-1 (audio transcription) model separately
  if (model === 'whisper-1') {
    throw new Error('whisper-1 is an audio transcription model. Streaming is not supported for audio transcription. Use the voice transcription service directly.');
  }

  try {
    const stream = await client.chat.completions.create({
      model,
      messages: messages as any,
      temperature,
      max_tokens: maxTokens,
      response_format: options.responseFormat ? { type: options.responseFormat } : undefined,
      stream: true, // Enable streaming
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error: any) {
    console.error(`Error streaming agent ${options.agentId}:`, error.message);
    throw error;
  }
}

/**
 * Check if an agent is configured and enabled
 */
export function isAgentEnabled(agentId: AgentId): boolean {
  const config = getAgentConfig(agentId);
  if (!config.enabled) {
    return false;
  }
  
  const apiKey = getAgentApiKey(agentId);
  return !!apiKey;
}

/**
 * Get agent status
 */
export interface AgentStatus {
  id: AgentId;
  name: string;
  enabled: boolean;
  configured: boolean;
  model: string;
  contextLoaded: boolean;
}

export function getAgentStatus(agentId: AgentId): AgentStatus {
  const config = getAgentConfig(agentId);
  const configured = isAgentEnabled(agentId);
  
  try {
    const context = loadAgentContext(agentId);
    return {
      id: agentId,
      name: config.name,
      enabled: config.enabled,
      configured,
      model: config.defaultModel,
      contextLoaded: context.length > 0,
    };
  } catch (error) {
    return {
      id: agentId,
      name: config.name,
      enabled: config.enabled,
      configured,
      model: config.defaultModel,
      contextLoaded: false,
    };
  }
}

/**
 * Get all agent statuses
 */
export function getAllAgentStatuses(): AgentStatus[] {
  return Object.keys(AI_AGENTS).map(id => getAgentStatus(id as AgentId));
}

