/**
 * OpenAI Provider Implementation
 */

import OpenAI from 'openai';
import { ILLMProvider, LLMProvider, LLMMessage, LLMCompletionOptions, LLMCompletionResult, LLMStreamChunk } from './llmProvider';
import { logger } from '../utils/logger';

const log = logger.withContext('OpenAIProvider');

/**
 * OpenAI Provider Implementation
 */
export class OpenAIProvider implements ILLMProvider {
  private client: OpenAI | null = null;
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    if (apiKey) {
      this.client = new OpenAI({ apiKey });
    }
  }

  getProviderType(): LLMProvider {
    return 'openai';
  }

  isAvailable(): boolean {
    return this.client !== null && this.apiKey.length > 0;
  }

  /**
   * Complete a chat request
   */
  async complete(options: LLMCompletionOptions): Promise<LLMCompletionResult> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    try {
      const response = await this.client.chat.completions.create({
        model: options.model,
        messages: options.messages as any,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        response_format: options.responseFormat ? { type: options.responseFormat } : undefined,
        stream: false,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      return {
        content,
        inputTokens: response.usage?.prompt_tokens,
        outputTokens: response.usage?.completion_tokens,
        totalTokens: response.usage?.total_tokens,
      };
    } catch (error: any) {
      log.error('Error calling OpenAI', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Stream a chat request
   */
  async* stream(options: LLMCompletionOptions): AsyncGenerator<LLMStreamChunk, void, unknown> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    try {
      const stream = await this.client.chat.completions.create({
        model: options.model,
        messages: options.messages as any,
        temperature: options.temperature,
        max_tokens: options.maxTokens,
        response_format: options.responseFormat ? { type: options.responseFormat } : undefined,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          yield { content, done: false };
        }

        if (chunk.choices[0]?.finish_reason) {
          yield { content: '', done: true };
          return;
        }
      }

      yield { content: '', done: true };
    } catch (error: any) {
      log.error('Error streaming from OpenAI', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }
}

