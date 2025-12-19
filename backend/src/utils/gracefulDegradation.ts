/**
 * Graceful Degradation Utilities
 * 
 * Provides utilities for handling external service failures gracefully
 */

import { logger } from './logger';
import { retry, CircuitBreaker } from './retry';
import { AppError, ErrorCode } from './errors';

const degradationLogger = logger.withContext('GracefulDegradation');

export interface ServiceCallOptions {
  serviceName: string;
  operation: string;
  retryOptions?: {
    maxAttempts?: number;
    initialDelay?: number;
  };
  fallback?: () => Promise<any>;
  timeout?: number; // milliseconds
}

/**
 * Circuit breakers for different services
 */
const circuitBreakers = new Map<string, CircuitBreaker>();

/**
 * Get or create a circuit breaker for a service
 */
function getCircuitBreaker(serviceName: string): CircuitBreaker {
  if (!circuitBreakers.has(serviceName)) {
    circuitBreakers.set(
      serviceName,
      new CircuitBreaker(5, 60000, 30000) // 5 failures, 1 min timeout, 30s reset
    );
  }
  return circuitBreakers.get(serviceName)!;
}

/**
 * Call an external service with graceful degradation
 */
export async function callServiceWithDegradation<T>(
  serviceCall: () => Promise<T>,
  options: ServiceCallOptions
): Promise<T> {
  const { serviceName, operation, retryOptions, fallback, timeout } = options;
  const circuitBreaker = getCircuitBreaker(serviceName);

  try {
    // Wrap service call with timeout if specified
    let call = serviceCall;
    if (timeout) {
      call = async () => {
        return Promise.race([
          serviceCall(),
          new Promise<T>((_, reject) => {
            setTimeout(() => reject(new Error('Service call timeout')), timeout);
          }),
        ]);
      };
    }

    // Try with retry logic
    const result = await retry(
      () => circuitBreaker.execute(call),
      {
        maxAttempts: retryOptions?.maxAttempts || 3,
        initialDelay: retryOptions?.initialDelay || 1000,
      }
    );

    degradationLogger.debug(`Service call succeeded: ${serviceName}.${operation}`);
    return result;
  } catch (error) {
    degradationLogger.warn(`Service call failed: ${serviceName}.${operation}`, {
      error: (error as Error).message,
      circuitState: circuitBreaker.getState(),
    });

    // Try fallback if available
    if (fallback) {
      try {
        degradationLogger.info(`Attempting fallback for ${serviceName}.${operation}`);
        const fallbackResult = await fallback();
        degradationLogger.info(`Fallback succeeded for ${serviceName}.${operation}`);
        return fallbackResult;
      } catch (fallbackError) {
        degradationLogger.error(`Fallback also failed for ${serviceName}.${operation}`, fallbackError as Error);
        throw new AppError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          `Service ${serviceName} is unavailable and fallback failed`,
          503,
          {
            service: serviceName,
            operation,
            originalError: (error as Error).message,
            fallbackError: (fallbackError as Error).message,
          }
        );
      }
    }

    // If no fallback, throw a service unavailable error
    throw new AppError(
      ErrorCode.SERVICE_UNAVAILABLE,
      `Service ${serviceName} is temporarily unavailable`,
      503,
      {
        service: serviceName,
        operation,
        error: (error as Error).message,
      }
    );
  }
}

/**
 * Check if a service is available (circuit breaker state)
 */
export function isServiceAvailable(serviceName: string): boolean {
  const circuitBreaker = getCircuitBreaker(serviceName);
  return circuitBreaker.getState() !== 'open';
}

/**
 * Get service health status
 */
export function getServiceHealth(serviceName: string): {
  available: boolean;
  state: 'closed' | 'open' | 'half-open';
} {
  const circuitBreaker = getCircuitBreaker(serviceName);
  return {
    available: circuitBreaker.getState() !== 'open',
    state: circuitBreaker.getState(),
  };
}

/**
 * Reset a service's circuit breaker (for manual recovery)
 */
export function resetServiceCircuitBreaker(serviceName: string): void {
  const circuitBreaker = getCircuitBreaker(serviceName);
  circuitBreaker.reset();
  degradationLogger.info(`Circuit breaker reset for service: ${serviceName}`);
}

