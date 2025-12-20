/**
 * Error Tracking Service
 * 
 * Integrates with Sentry for error tracking and monitoring
 */

import * as Sentry from '@sentry/node';
import { logger } from './logger';
import { AppError } from './errors';

const trackingLogger = logger.withContext('ErrorTracking');

let isInitialized = false;

/**
 * Initialize Sentry error tracking
 */
export function initializeErrorTracking(): void {
  if (isInitialized) {
    return;
  }

  const dsn = process.env.SENTRY_DSN;
  const environment = process.env.NODE_ENV || 'development';

  if (!dsn) {
    trackingLogger.warn('Sentry DSN not configured. Error tracking disabled.');
    return;
  }

  try {
    Sentry.init({
      dsn,
      environment,
      tracesSampleRate: environment === 'production' ? 0.1 : 1.0, // 10% in prod, 100% in dev
      profilesSampleRate: environment === 'production' ? 0.1 : 1.0,
      beforeSend(event: any, hint: any) {
        // Filter out operational errors (expected errors)
        if (hint.originalException instanceof AppError && hint.originalException.isOperational) {
          // Only send operational errors if they're marked as important
          return null; // Don't send to Sentry
        }
        return event;
      },
      integrations: [
        // Automatically instrument Express
        Sentry.expressIntegration({
          // Only track errors, not all requests
          tracing: false,
        }),
      ],
    });

    isInitialized = true;
    trackingLogger.info('Sentry error tracking initialized', { environment });
  } catch (error) {
    trackingLogger.error('Failed to initialize Sentry', error as Error);
  }
}

/**
 * Capture an exception to Sentry
 */
export function captureException(error: Error, context?: Record<string, any>): void {
  if (!isInitialized) {
    return;
  }

  try {
    if (context) {
      Sentry.setContext('error_context', context);
    }

    Sentry.captureException(error);

    // Clear context after sending
    if (context) {
      Sentry.setContext('error_context', {});
    }
  } catch (err) {
    trackingLogger.error('Failed to capture exception to Sentry', err as Error);
  }
}

/**
 * Capture a message to Sentry
 */
export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, any>): void {
  if (!isInitialized) {
    return;
  }

  try {
    if (context) {
      Sentry.setContext('message_context', context);
    }

    Sentry.captureMessage(message, level);

    // Clear context after sending
    if (context) {
      Sentry.setContext('message_context', {});
    }
  } catch (err) {
    trackingLogger.error('Failed to capture message to Sentry', err as Error);
  }
}

/**
 * Add user context to Sentry
 */
export function setUserContext(userId: string, email?: string, username?: string): void {
  if (!isInitialized) {
    return;
  }

  try {
    Sentry.setUser({
      id: userId,
      email,
      username,
    });
  } catch (err) {
    trackingLogger.error('Failed to set user context in Sentry', err as Error);
  }
}

/**
 * Clear user context from Sentry
 */
export function clearUserContext(): void {
  if (!isInitialized) {
    return;
  }

  try {
    Sentry.setUser(null);
  } catch (err) {
    trackingLogger.error('Failed to clear user context in Sentry', err as Error);
  }
}

/**
 * Add breadcrumb to Sentry
 */
export function addBreadcrumb(message: string, category: string, level: Sentry.SeverityLevel = 'info', data?: Record<string, any>): void {
  if (!isInitialized) {
    return;
  }

  try {
    Sentry.addBreadcrumb({
      message,
      category,
      level,
      data,
      timestamp: Date.now() / 1000,
    });
  } catch (err) {
    trackingLogger.error('Failed to add breadcrumb to Sentry', err as Error);
  }
}

/**
 * Wrap a function with Sentry transaction
 */
export async function withTransaction<T>(
  name: string,
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  if (!isInitialized) {
    return fn();
  }

  const transaction = Sentry.startTransaction({
    name,
    op: operation,
  });

  try {
    const result = await fn();
    transaction.setStatus('ok');
    return result;
  } catch (error) {
    transaction.setStatus('internal_error');
    throw error;
  } finally {
    transaction.finish();
  }
}

