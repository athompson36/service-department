/**
 * Logger Service
 * Centralized logging with environment-aware behavior
 */

const isDevelopment = process.env.NODE_ENV === 'development';

class Logger {
  /**
   * Log info message (only in development)
   */
  info(message, ...args) {
    if (isDevelopment) {
      console.log(`[INFO] ${message}`, ...args);
    }
  }

  /**
   * Log warning message (only in development)
   */
  warn(message, ...args) {
    if (isDevelopment) {
      console.warn(`[WARN] ${message}`, ...args);
    }
  }

  /**
   * Log error message (always logged)
   */
  error(message, error, ...args) {
    if (error) {
      console.error(`[ERROR] ${message}`, error, ...args);
    } else {
      console.error(`[ERROR] ${message}`, ...args);
    }
  }

  /**
   * Log debug message (only in development)
   */
  debug(message, ...args) {
    if (isDevelopment) {
      console.debug(`[DEBUG] ${message}`, ...args);
    }
  }

  /**
   * Log with context (for component-specific logging)
   */
  withContext(context) {
    return {
      info: (message, ...args) => this.info(`[${context}] ${message}`, ...args),
      warn: (message, ...args) => this.warn(`[${context}] ${message}`, ...args),
      error: (message, error, ...args) => this.error(`[${context}] ${message}`, error, ...args),
      debug: (message, ...args) => this.debug(`[${context}] ${message}`, ...args),
    };
  }
}

export const logger = new Logger();
export default logger;

