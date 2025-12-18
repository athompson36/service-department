/**
 * Structured Logger
 * 
 * Provides structured logging with different log levels and JSON output support
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  context?: string;
  data?: any;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private minLevel: LogLevel;
  private context?: string;

  constructor(context?: string) {
    this.context = context;
    // Set minimum log level based on environment
    const envLevel = process.env.LOG_LEVEL?.toUpperCase();
    this.minLevel = envLevel === 'DEBUG' ? LogLevel.DEBUG :
                    envLevel === 'INFO' ? LogLevel.INFO :
                    envLevel === 'WARN' ? LogLevel.WARN :
                    envLevel === 'ERROR' ? LogLevel.ERROR :
                    process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO;
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.minLevel;
  }

  private formatLog(level: string, message: string, data?: any, error?: Error): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (this.context) {
      entry.context = this.context;
    }

    if (data !== undefined) {
      entry.data = data;
    }

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      };
    }

    return entry;
  }

  private output(entry: LogEntry): void {
    // In production, output as JSON for log aggregation
    if (process.env.NODE_ENV === 'production' || process.env.LOG_FORMAT === 'json') {
      console.log(JSON.stringify(entry));
    } else {
      // In development, use readable format
      const contextStr = entry.context ? `[${entry.context}] ` : '';
      const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : '';
      const errorStr = entry.error ? ` Error: ${entry.error.name} - ${entry.error.message}` : '';
      console.log(`${entry.timestamp} ${entry.level} ${contextStr}${entry.message}${dataStr}${errorStr}`);
    }
  }

  debug(message: string, data?: any): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      this.output(this.formatLog('DEBUG', message, data));
    }
  }

  info(message: string, data?: any): void {
    if (this.shouldLog(LogLevel.INFO)) {
      this.output(this.formatLog('INFO', message, data));
    }
  }

  warn(message: string, data?: any): void {
    if (this.shouldLog(LogLevel.WARN)) {
      this.output(this.formatLog('WARN', message, data));
    }
  }

  error(message: string, error?: Error, data?: any): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      this.output(this.formatLog('ERROR', message, data, error));
    }
  }

  /**
   * Create a new logger instance with a specific context
   */
  withContext(context: string): Logger {
    return new Logger(context);
  }
}

// Export singleton instance
export const logger = new Logger();

// Export class for creating context-specific loggers
export default Logger;

