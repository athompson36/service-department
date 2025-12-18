/**
 * Retry Utility
 * 
 * Provides retry logic with exponential backoff for transient failures
 */

import { logger } from './logger';

const retryLogger = logger.withContext('Retry');

export interface RetryOptions {
  maxAttempts?: number;
  initialDelay?: number;
  maxDelay?: number;
  backoffMultiplier?: number;
  retryableErrors?: (error: Error) => boolean;
}

const DEFAULT_OPTIONS: Required<Omit<RetryOptions, 'retryableErrors'>> = {
  maxAttempts: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  backoffMultiplier: 2,
};

/**
 * Default function to determine if an error is retryable
 */
function isRetryableError(error: Error): boolean {
  // Network errors
  if (error.message.includes('ECONNRESET') ||
      error.message.includes('ETIMEDOUT') ||
      error.message.includes('ENOTFOUND') ||
      error.message.includes('ECONNREFUSED')) {
    return true;
  }

  // HTTP status codes that are retryable
  if ((error as any).statusCode) {
    const statusCode = (error as any).statusCode;
    // 429 (Too Many Requests), 500, 502, 503, 504
    return [429, 500, 502, 503, 504].includes(statusCode);
  }

  // Rate limiting errors
  if (error.message.includes('rate limit') || error.message.includes('Rate limit')) {
    return true;
  }

  // Timeout errors
  if (error.message.includes('timeout') || error.message.includes('Timeout')) {
    return true;
  }

  return false;
}

/**
 * Sleep for a given number of milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calculate delay with exponential backoff
 */
function calculateDelay(attempt: number, options: Required<Omit<RetryOptions, 'retryableErrors'>>): number {
  const delay = Math.min(
    options.initialDelay * Math.pow(options.backoffMultiplier, attempt - 1),
    options.maxDelay
  );
  
  // Add jitter to prevent thundering herd
  const jitter = Math.random() * 0.3 * delay; // Up to 30% jitter
  return delay + jitter;
}

/**
 * Retry a function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = {
    ...DEFAULT_OPTIONS,
    ...options,
    retryableErrors: options.retryableErrors || isRetryableError,
  };

  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // Check if error is retryable
      if (!opts.retryableErrors(lastError)) {
        retryLogger.debug('Error is not retryable', {
          error: lastError.message,
          attempt,
        });
        throw lastError;
      }

      // If this was the last attempt, throw the error
      if (attempt === opts.maxAttempts) {
        retryLogger.warn('Max retry attempts reached', {
          error: lastError.message,
          attempts: attempt,
        });
        throw lastError;
      }

      // Calculate delay and wait
      const delay = calculateDelay(attempt, opts);
      retryLogger.debug('Retrying after delay', {
        error: lastError.message,
        attempt,
        nextAttempt: attempt + 1,
        delayMs: delay,
      });

      await sleep(delay);
    }
  }

  // This should never be reached, but TypeScript needs it
  throw lastError || new Error('Retry failed');
}

/**
 * Retry with circuit breaker pattern
 * Prevents cascading failures by stopping retries after too many failures
 */
export class CircuitBreaker {
  private failures: number = 0;
  private lastFailureTime: number = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private failureThreshold: number = 5,
    private timeout: number = 60000, // 1 minute
    private resetTimeout: number = 30000 // 30 seconds
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check if circuit is open
    if (this.state === 'open') {
      const timeSinceLastFailure = Date.now() - this.lastFailureTime;
      if (timeSinceLastFailure < this.timeout) {
        throw new Error('Circuit breaker is open. Service unavailable.');
      }
      // Try to reset
      this.state = 'half-open';
    }

    try {
      const result = await fn();
      // Success - reset failures
      this.failures = 0;
      if (this.state === 'half-open') {
        this.state = 'closed';
      }
      return result;
    } catch (error) {
      this.failures++;
      this.lastFailureTime = Date.now();

      if (this.failures >= this.failureThreshold) {
        this.state = 'open';
        retryLogger.warn('Circuit breaker opened', {
          failures: this.failures,
          threshold: this.failureThreshold,
        });
      }

      throw error;
    }
  }

  getState(): 'closed' | 'open' | 'half-open' {
    return this.state;
  }

  reset(): void {
    this.failures = 0;
    this.state = 'closed';
    this.lastFailureTime = 0;
  }
}

