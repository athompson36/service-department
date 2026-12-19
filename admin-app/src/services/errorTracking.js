/**
 * Error Tracking Service
 * Integrates Sentry for production error reporting
 * 
 * @module services/errorTracking
 * @description Provides Sentry integration for capturing and reporting errors
 * from production. Handles initialization, context setting, and error capture.
 */

import logger from './logger';

const log = logger.withContext('ErrorTracking');

let sentryInitialized = false;
let Sentry = null;

/**
 * Initialize Sentry error tracking
 * @param {Object} config - Sentry configuration
 * @param {string} config.dsn - Sentry DSN (Data Source Name)
 * @param {string} config.environment - Environment (development, staging, production)
 * @param {string} config.release - Release version
 * @param {Object} config.user - User information
 */
export function initializeErrorTracking(config = {}) {
  try {
    // Check if Sentry is available (will be loaded via CDN or npm package)
    if (typeof window !== 'undefined' && window.Sentry) {
      Sentry = window.Sentry;
    } else {
      // Try to import from @sentry/react if available
      try {
        // Dynamic import to avoid breaking if package not installed
        // In production, this should be a regular import
        Sentry = require('@sentry/react');
      } catch (e) {
        log.warn('Sentry not available. Error tracking will be disabled.');
        log.warn('To enable error tracking, install @sentry/react: npm install @sentry/react');
        return false;
      }
    }

    if (!Sentry || !config.dsn) {
      log.warn('Sentry DSN not configured. Error tracking disabled.');
      return false;
    }

    // Initialize Sentry
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment || process.env.NODE_ENV || 'development',
      release: config.release || '1.0.0',
      integrations: [
        // Browser integrations
        ...(Sentry.browserTracingIntegration ? [Sentry.browserTracingIntegration()] : []),
        ...(Sentry.replayIntegration ? [Sentry.replayIntegration({
          maskAllText: true,
          blockAllMedia: true,
        })] : []),
      ],
      tracesSampleRate: config.environment === 'production' ? 0.1 : 1.0,
      replaysSessionSampleRate: config.environment === 'production' ? 0.1 : 0.5,
      replaysOnErrorSampleRate: 1.0,
      beforeSend(event, hint) {
        // Filter out sensitive data
        if (event.request) {
          // Remove sensitive headers
          if (event.request.headers) {
            delete event.request.headers['Authorization'];
            delete event.request.headers['X-API-Key'];
          }
          // Remove sensitive query params
          if (event.request.query_string) {
            const params = new URLSearchParams(event.request.query_string);
            params.delete('apiKey');
            params.delete('token');
            event.request.query_string = params.toString();
          }
        }
        return event;
      },
    });

    // Set user context if provided
    if (config.user) {
      setUserContext(config.user);
    }

    sentryInitialized = true;
    log.info('Sentry error tracking initialized', { environment: config.environment });
    return true;
  } catch (error) {
    log.error('Failed to initialize Sentry', error);
    return false;
  }
}

/**
 * Set user context for error tracking
 * @param {Object} user - User information
 * @param {string} user.id - User ID
 * @param {string} user.email - User email
 * @param {string} user.username - Username
 */
export function setUserContext(user) {
  if (!sentryInitialized || !Sentry) return;

  try {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      username: user.username,
    });
    log.debug('User context set for error tracking', { userId: user.id });
  } catch (error) {
    log.error('Failed to set user context', error);
  }
}

/**
 * Clear user context
 */
export function clearUserContext() {
  if (!sentryInitialized || !Sentry) return;

  try {
    Sentry.setUser(null);
    log.debug('User context cleared');
  } catch (error) {
    log.error('Failed to clear user context', error);
  }
}

/**
 * Capture an exception
 * @param {Error} error - The error to capture
 * @param {Object} context - Additional context
 */
export function captureException(error, context = {}) {
  if (!sentryInitialized || !Sentry) {
    // Fallback to console if Sentry not available
    log.error('Error (Sentry not available):', error, context);
    return;
  }

  try {
    Sentry.captureException(error, {
      contexts: {
        react: context.react,
        custom: context.custom || {},
      },
      tags: context.tags || {},
      extra: context.extra || {},
    });
    log.debug('Exception captured by Sentry', { error: error.message });
  } catch (err) {
    log.error('Failed to capture exception', err);
  }
}

/**
 * Capture a message
 * @param {string} message - The message to capture
 * @param {string} level - Severity level (info, warning, error)
 * @param {Object} context - Additional context
 */
export function captureMessage(message, level = 'info', context = {}) {
  if (!sentryInitialized || !Sentry) {
    const logMethod = level === 'warning' ? 'warn' : (typeof log[level] === 'function' ? level : 'info');
    log[logMethod]('Message (Sentry not available):', message, context);
    return;
  }

  try {
    Sentry.captureMessage(message, {
      level,
      tags: context.tags || {},
      extra: context.extra || {},
    });
    log.debug('Message captured by Sentry', { message, level });
  } catch (error) {
    log.error('Failed to capture message', error);
  }
}

/**
 * Add breadcrumb for debugging
 * @param {Object} breadcrumb - Breadcrumb data
 * @param {string} breadcrumb.message - Breadcrumb message
 * @param {string} breadcrumb.category - Breadcrumb category
 * @param {string} breadcrumb.level - Severity level
 */
export function addBreadcrumb(breadcrumb) {
  if (!sentryInitialized || !Sentry) {
    return;
  }

  try {
    Sentry.addBreadcrumb({
      message: breadcrumb.message,
      category: breadcrumb.category || 'custom',
      level: breadcrumb.level || 'info',
      data: breadcrumb.data || {},
      timestamp: Date.now() / 1000,
    });
  } catch (error) {
    log.error('Failed to add breadcrumb', error);
  }
}

/**
 * Set additional context
 * @param {string} key - Context key
 * @param {Object} context - Context data
 */
export function setContext(key, context) {
  if (!sentryInitialized || !Sentry) return;

  try {
    Sentry.setContext(key, context);
  } catch (error) {
    log.error('Failed to set context', error);
  }
}

/**
 * Check if Sentry is initialized
 * @returns {boolean} True if Sentry is initialized
 */
export function isInitialized() {
  return sentryInitialized;
}

export default {
  initializeErrorTracking,
  setUserContext,
  clearUserContext,
  captureException,
  captureMessage,
  addBreadcrumb,
  setContext,
  isInitialized,
};

