/**
 * Local LLM Service
 * Supports local LLM inference servers (Ollama, LM Studio, vLLM, etc.)
 */

import { ILLMProvider, LLMProvider, LLMMessage, LLMCompletionOptions, LLMCompletionResult, LLMStreamChunk } from './llmProvider';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const log = logger.withContext('LocalLLMService');

export interface LocalLLMConfig {
  baseUrl: string;
  apiKey?: string;
  defaultModel?: string;
  timeout?: number;
}

/**
 * Local LLM Provider Implementation
 * Supports OpenAI-compatible local inference servers
 */
export class LocalLLMProvider implements ILLMProvider {
  private config: LocalLLMConfig;
  private available: boolean = false;

  constructor(config?: Partial<LocalLLMConfig>) {
    this.config = {
      baseUrl: config?.baseUrl || env.localLLMBaseUrl || 'http://localhost:11434', // Default Ollama port
      apiKey: config?.apiKey || env.localLLMApiKey,
      defaultModel: config?.defaultModel || env.localLLMDefaultModel || 'llama2',
      timeout: config?.timeout || 30000, // 30 seconds
    };

    // Check availability on initialization
    this.checkAvailability().catch(err => {
      log.warn('Local LLM not available on initialization', { error: err.message });
    });
  }

  getProviderType(): LLMProvider {
    return 'local';
  }

  /**
   * Check if local LLM server is available
   */
  async checkAvailability(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/tags`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(5000), // 5 second timeout for health check
      });

      if (response.ok) {
        this.available = true;
        log.info('Local LLM server is available', { baseUrl: this.config.baseUrl });
        return true;
      } else {
        this.available = false;
        return false;
      }
    } catch (error: any) {
      this.available = false;
      log.debug('Local LLM server not available', { error: error.message });
      return false;
    }
  }

  isAvailable(): boolean {
    return this.available;
  }

  /**
   * Get request headers
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    return headers;
  }

  /**
   * Convert messages to local LLM format
   */
  private convertMessages(messages: LLMMessage[]): Array<{ role: string; content: string }> {
    return messages.map(msg => {
      // Handle string content
      if (typeof msg.content === 'string') {
        return {
          role: msg.role,
          content: msg.content,
        };
      }

      // Handle array content (multimodal) - extract text only for local LLMs
      const textParts = msg.content
        .filter(item => item.type === 'text')
        .map(item => item.text || '')
        .join('\n');

      return {
        role: msg.role,
        content: textParts || '[Image content not supported by local LLM]',
      };
    });
  }

  /**
   * Complete a chat request
   */
  async complete(options: LLMCompletionOptions): Promise<LLMCompletionResult> {
    if (!this.available) {
      await this.checkAvailability();
      if (!this.available) {
        throw new Error('Local LLM server is not available');
      }
    }

    const model = options.model || this.config.defaultModel || 'llama2';
    const messages = this.convertMessages(options.messages);

    const requestBody: any = {
      model,
      messages,
      stream: false,
    };

    if (options.temperature !== undefined) {
      requestBody.temperature = options.temperature;
    }

    if (options.maxTokens !== undefined) {
      requestBody.max_tokens = options.maxTokens;
    }

    if (options.responseFormat === 'json_object') {
      // Some local LLMs support JSON mode
      requestBody.response_format = { type: 'json_object' };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Local LLM API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();

      // Handle different response formats
      let content: string;
      let inputTokens: number | undefined;
      let outputTokens: number | undefined;

      if (data.choices && data.choices[0]?.message?.content) {
        // OpenAI-compatible format
        content = data.choices[0].message.content;
        inputTokens = data.usage?.prompt_tokens;
        outputTokens = data.usage?.completion_tokens;
      } else if (data.message?.content) {
        // Ollama format
        content = data.message.content;
        inputTokens = data.prompt_eval_count;
        outputTokens = data.eval_count;
      } else if (data.content) {
        // Direct content format
        content = data.content;
      } else {
        throw new Error('Unexpected response format from local LLM');
      }

      return {
        content,
        inputTokens,
        outputTokens,
        totalTokens: inputTokens && outputTokens ? inputTokens + outputTokens : undefined,
      };
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw new Error('Local LLM request timeout');
      }
      log.error('Error calling local LLM', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Stream a chat request
   */
  async* stream(options: LLMCompletionOptions): AsyncGenerator<LLMStreamChunk, void, unknown> {
    if (!this.available) {
      await this.checkAvailability();
      if (!this.available) {
        throw new Error('Local LLM server is not available');
      }
    }

    const model = options.model || this.config.defaultModel || 'llama2';
    const messages = this.convertMessages(options.messages);

    const requestBody: any = {
      model,
      messages,
      stream: true,
    };

    if (options.temperature !== undefined) {
      requestBody.temperature = options.temperature;
    }

    if (options.maxTokens !== undefined) {
      requestBody.max_tokens = options.maxTokens;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout || 30000);

      const response = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Local LLM API error: ${response.status} - ${errorText}`);
      }

      if (!response.body) {
        throw new Error('No response body from local LLM');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          
          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.trim() === '') continue;

            try {
              // Handle different streaming formats
              let data: any;
              
              if (line.startsWith('data: ')) {
                // SSE format
                const jsonStr = line.slice(6);
                if (jsonStr === '[DONE]') {
                  yield { content: '', done: true };
                  return;
                }
                data = JSON.parse(jsonStr);
              } else {
                // Direct JSON
                data = JSON.parse(line);
              }

              // Extract content based on format
              let content = '';
              let done = false;

              if (data.choices && data.choices[0]?.delta?.content) {
                // OpenAI-compatible format
                content = data.choices[0].delta.content || '';
                done = data.choices[0].finish_reason !== null;
              } else if (data.message?.content) {
                // Ollama format
                content = data.message.content || '';
                done = data.done === true;
              } else if (data.content) {
                // Direct content format
                content = data.content || '';
                done = data.done === true;
              } else if (data.done) {
                done = true;
              }

              if (content) {
                yield { content, done: false };
              }

              if (done) {
                yield { content: '', done: true };
                return;
              }
            } catch (parseError) {
              // Skip invalid JSON lines
              log.debug('Skipping invalid JSON line', { line });
            }
          }
        }

        // Process remaining buffer
        if (buffer.trim()) {
          try {
            const data = JSON.parse(buffer);
            const content = data.message?.content || data.content || '';
            if (content) {
              yield { content, done: false };
            }
          } catch (parseError) {
            // Ignore parse errors for remaining buffer
          }
        }

        yield { content: '', done: true };
      } finally {
        reader.releaseLock();
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw new Error('Local LLM stream timeout');
      }
      log.error('Error streaming from local LLM', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }
}

// Export singleton instance
export const localLLMProvider = new LocalLLMProvider();
export default localLLMProvider;

