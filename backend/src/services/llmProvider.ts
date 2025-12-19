/**
 * LLM Provider Abstraction
 * Supports both OpenAI and local LLM backends
 */

export type LLMProvider = 'openai' | 'local';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: 'text' | 'image_url'; text?: string; image_url?: { url: string; detail?: 'low' | 'high' | 'auto' } }>;
}

export interface LLMCompletionOptions {
  model: string;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'json_object' | 'text';
  stream?: boolean;
}

export interface LLMCompletionResult {
  content: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface LLMStreamChunk {
  content: string;
  done: boolean;
}

/**
 * LLM Provider Interface
 */
export interface ILLMProvider {
  /**
   * Get the provider type
   */
  getProviderType(): LLMProvider;

  /**
   * Check if the provider is available/configured
   */
  isAvailable(): boolean;

  /**
   * Complete a chat request
   */
  complete(options: LLMCompletionOptions): Promise<LLMCompletionResult>;

  /**
   * Stream a chat request
   */
  stream(options: LLMCompletionOptions): AsyncGenerator<LLMStreamChunk, void, unknown>;
}

