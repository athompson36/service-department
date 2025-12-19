/**
 * AI Agent Service
 * 
 * Centralized service for managing AI agents with configurable models and contexts
 */

import OpenAI from 'openai';
import { AgentId, getAgentConfig, loadAgentContext, AI_AGENTS } from '../config/aiAgents';
import { env } from '../config/env';
import { aiAgentMonitoring } from './aiAgentMonitoring';
import { aiAgentCache } from './aiAgentCache';
import { aiCostTracking } from './aiCostTracking';
import { getLLMProvider } from './llmProviderFactory';
import { LLMMessage } from './llmProvider';
import { logger } from '../utils/logger';

// Store for OpenAI clients (one per API key) - kept for backward compatibility
const clients = new Map<string, OpenAI>();
const routeLogger = logger.withContext('AIAgentService');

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
  forceProvider?: 'openai' | 'local';
}

export async function executeAgentTask(options: AgentTaskOptions): Promise<string> {
  const config = getAgentConfig(options.agentId);
  
  if (!config.enabled) {
    throw new Error(`Agent ${config.name} is disabled`);
  }

  const apiKey = options.apiKey || getAgentApiKey(options.agentId);
  
  // Get LLM provider (OpenAI or Local LLM)
  const provider = getLLMProvider(options.agentId, apiKey, options.forceProvider);
  
  if (!provider.isAvailable()) {
    throw new Error(`LLM provider not available for agent ${config.name}`);
  }

  // Load agent context
  const context = loadAgentContext(options.agentId);
  
  // Build messages with context
  const systemMessage: LLMMessage = {
    role: 'system',
    content: context,
  };

  const messages: LLMMessage[] = [systemMessage, ...options.messages.map(msg => ({
    role: msg.role,
    content: msg.content,
  }))];

  // Get model and parameters
  const model = options.customModel || config.defaultModel;
  const temperature = options.customTemperature ?? config.temperature ?? 0.7;
  const maxTokens = options.customMaxTokens ?? config.maxTokens;

  // Handle whisper-1 (audio transcription) model separately
  if (model === 'whisper-1') {
    throw new Error('whisper-1 is an audio transcription model. Use the voice transcription service directly with audio files, not through the chat completions endpoint.');
  }

  const startTime = Date.now();
  let responseTime = 0;
  let tokensUsed = 0;
  let cost = 0;
  let success = false;
  let errorMessage: string | undefined;

  try {
    // Check cache first
    const cachedResponse = aiAgentCache.get(options.agentId, messages, model);
    if (cachedResponse) {
      routeLogger.debug('Cache hit for agent', { agentId: options.agentId, model, provider: provider.getProviderType() });
      responseTime = Date.now() - startTime;
      await aiAgentMonitoring.recordPerformance({
        agentId: options.agentId,
        model,
        success: true,
        responseTime,
        tokensUsed: 0, // Cached, no tokens used
        cost: 0, // Cached, no cost
      });
      return cachedResponse;
    }

    // Execute request using provider
    const result = await provider.complete({
      model,
      messages,
      temperature,
      maxTokens,
      responseFormat: options.responseFormat,
      stream: false,
    });

    responseTime = Date.now() - startTime;

    const content = result.content;
    if (!content) {
      throw new Error('No response from AI agent');
    }

    // Calculate tokens and cost
    const inputTokens = result.inputTokens || 0;
    const outputTokens = result.outputTokens || 0;
    tokensUsed = inputTokens + outputTokens;
    
    // Only track cost for OpenAI (local LLM has no cost)
    if (provider.getProviderType() === 'openai') {
      cost = aiCostTracking.recordCost(options.agentId, model, inputTokens, outputTokens);
    } else {
      cost = 0; // Local LLM has no cost
    }

    // Cache the response
    aiAgentCache.set(options.agentId, messages, model, content, tokensUsed, cost);

    success = true;

    routeLogger.debug('Agent task completed', {
      agentId: options.agentId,
      model,
      provider: provider.getProviderType(),
      responseTime,
      tokensUsed,
      cost: cost.toFixed(4),
    });

    return content;
  } catch (error: any) {
    responseTime = Date.now() - startTime;
    errorMessage = error.message || 'Unknown error';
    success = false;

    routeLogger.error('Error executing agent', {
      agentId: options.agentId,
      model,
      error: errorMessage,
      responseTime,
    });

    // Record failure
    await aiAgentMonitoring.recordPerformance({
      agentId: options.agentId,
      model,
      success: false,
      responseTime,
      errorMessage,
    });

    // Enhanced error handling
    if (error.status === 429) {
      throw new Error(`Rate limit exceeded for agent ${config.name}. Please try again later.`);
    } else if (error.status === 401) {
      throw new Error(`Invalid API key for agent ${config.name}`);
    } else if (error.status === 500) {
      throw new Error(`OpenAI service error. Please try again later.`);
    } else if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
      throw new Error(`Network error connecting to OpenAI. Please check your connection.`);
    }

    throw error;
  } finally {
    // Record performance metrics
    await aiAgentMonitoring.recordPerformance({
      agentId: options.agentId,
      model,
      success,
      responseTime,
      tokensUsed: success ? tokensUsed : undefined,
      cost: success ? cost : undefined,
      errorMessage,
    });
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
  
  // Get LLM provider (OpenAI or Local LLM)
  const provider = getLLMProvider(options.agentId, apiKey, options.forceProvider);
  
  if (!provider.isAvailable()) {
    throw new Error(`LLM provider not available for agent ${config.name}`);
  }

  // Load agent context
  const context = loadAgentContext(options.agentId);
  
  // Build messages with context
  const systemMessage: LLMMessage = {
    role: 'system',
    content: context,
  };

  const messages: LLMMessage[] = [systemMessage, ...options.messages.map(msg => ({
    role: msg.role,
    content: msg.content,
  }))];

  // Get model and parameters
  const model = options.customModel || config.defaultModel;
  const temperature = options.customTemperature ?? config.temperature ?? 0.7;
  const maxTokens = options.customMaxTokens ?? config.maxTokens;

  // Handle whisper-1 (audio transcription) model separately
  if (model === 'whisper-1') {
    throw new Error('whisper-1 is an audio transcription model. Streaming is not supported for audio transcription. Use the voice transcription service directly.');
  }

  try {
    const stream = provider.stream({
      model,
      messages,
      temperature,
      maxTokens,
      responseFormat: options.responseFormat,
      stream: true,
    });

    for await (const chunk of stream) {
      if (chunk.content) {
        yield chunk.content;
      }
      if (chunk.done) {
        return;
      }
    }
  } catch (error: any) {
    routeLogger.error(`Error streaming agent ${options.agentId}`, { error: error.message });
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

