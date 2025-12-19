/**
 * LLM Provider Factory
 * Creates and manages LLM providers (OpenAI, Local LLM)
 */

import { ILLMProvider, LLMProvider } from './llmProvider';
import { OpenAIProvider } from './openaiProvider';
import { LocalLLMProvider } from './localLLMService';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const log = logger.withContext('LLMProviderFactory');

// Cache for providers
const providerCache = new Map<string, ILLMProvider>();

/**
 * Get LLM provider for an agent
 * Supports per-agent provider configuration via environment variables
 */
export function getLLMProvider(
  agentId: string,
  apiKey?: string,
  forceProvider?: LLMProvider
): ILLMProvider {
  // Determine provider
  let provider: LLMProvider = 'openai';
  
  if (forceProvider) {
    provider = forceProvider;
  } else {
    // Check for agent-specific provider config
    const agentProviderEnv = process.env[`LLM_PROVIDER_${agentId.toUpperCase().replace(/-/g, '_')}`];
    if (agentProviderEnv === 'local') {
      provider = 'local';
    } else if (env.localLLMEnabled && !apiKey) {
      // Use local LLM if enabled and no API key provided
      provider = 'local';
    }
  }

  // Create cache key
  const cacheKey = `${provider}_${agentId}_${apiKey || 'default'}`;

  // Return cached provider if available
  if (providerCache.has(cacheKey)) {
    return providerCache.get(cacheKey)!;
  }

  // Create new provider
  let llmProvider: ILLMProvider;

  if (provider === 'local') {
    log.info('Using local LLM provider', { agentId, baseUrl: env.localLLMBaseUrl });
    llmProvider = new LocalLLMProvider({
      baseUrl: env.localLLMBaseUrl,
      apiKey: env.localLLMApiKey,
      defaultModel: env.localLLMDefaultModel,
    });
  } else {
    const key = apiKey || env.openaiApiKey;
    if (!key) {
      log.warn('No OpenAI API key, falling back to local LLM', { agentId });
      llmProvider = new LocalLLMProvider({
        baseUrl: env.localLLMBaseUrl,
        apiKey: env.localLLMApiKey,
        defaultModel: env.localLLMDefaultModel,
      });
    } else {
      log.info('Using OpenAI provider', { agentId });
      llmProvider = new OpenAIProvider(key);
    }
  }

  // Cache provider
  providerCache.set(cacheKey, llmProvider);

  return llmProvider;
}

/**
 * Check if local LLM is available
 */
export async function isLocalLLMAvailable(): Promise<boolean> {
  const provider = new LocalLLMProvider();
  return await provider.checkAvailability();
}

/**
 * Clear provider cache
 */
export function clearProviderCache(): void {
  providerCache.clear();
}

