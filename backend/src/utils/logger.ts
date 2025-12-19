/**
 * Structured Logger
 * 
 * Provides structured logging with different log levels and JSON output support
 * Supports file-based logging for production environments
 */

import * as fs from 'fs';
import * as path from 'path';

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
  private logDir: string;
  private enableFileLogging: boolean;

  constructor(context?: string) {
    this.context = context;
    // Set minimum log level based on environment
    const envLevel = process.env.LOG_LEVEL?.toUpperCase();
    this.minLevel = envLevel === 'DEBUG' ? LogLevel.DEBUG :
                    envLevel === 'INFO' ? LogLevel.INFO :
                    envLevel === 'WARN' ? LogLevel.WARN :
                    envLevel === 'ERROR' ? LogLevel.ERROR :
                    process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO;

    // File logging configuration
    this.enableFileLogging = process.env.ENABLE_FILE_LOGGING === 'true' || process.env.NODE_ENV === 'production';
    this.logDir = process.env.LOG_DIR || path.join(process.cwd(), 'logs');

    // Create logs directory if file logging is enabled
    if (this.enableFileLogging) {
      try {
        if (!fs.existsSync(this.logDir)) {
          fs.mkdirSync(this.logDir, { recursive: true });
        }
      } catch (error) {
        console.error('Failed to create logs directory:', error);
        this.enableFileLogging = false;
      }
    }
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

  private getLogFileName(level: string): string {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return path.join(this.logDir, `app-${level.toLowerCase()}-${date}.log`);
  }

  private writeToFile(entry: LogEntry, level: string): void {
    if (!this.enableFileLogging) {
      return;
    }

    try {
      const logFile = this.getLogFileName(level);
      
      // Check file size and rotate if needed (before writing)
      if (fs.existsSync(logFile)) {
        const stats = fs.statSync(logFile);
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (stats.size >= maxSize) {
          // Import rotation utility dynamically to avoid circular dependency
          try {
            const { rotateLogFile } = require('./logRotation');
            rotateLogFile(logFile);
          } catch (rotationError) {
            // If rotation fails, continue with normal logging
            console.error('Failed to rotate log file:', rotationError);
          }
        }
      }
      
      const logLine = JSON.stringify(entry) + '\n';
      fs.appendFileSync(logFile, logLine, { encoding: 'utf8' });
    } catch (error) {
      // Fallback to console if file write fails
      console.error('Failed to write to log file:', error);
    }
  }

  private output(entry: LogEntry, level: string): void {
    // Write to file if enabled
    if (this.enableFileLogging) {
      this.writeToFile(entry, level);
    }

    // Always output to console as well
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
      this.output(this.formatLog('DEBUG', message, data), 'debug');
    }
  }

  info(message: string, data?: any): void {
    if (this.shouldLog(LogLevel.INFO)) {
      this.output(this.formatLog('INFO', message, data), 'info');
    }
  }

  warn(message: string, data?: any): void {
    if (this.shouldLog(LogLevel.WARN)) {
      this.output(this.formatLog('WARN', message, data), 'warn');
    }
  }

  error(message: string, error?: Error, data?: any): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      this.output(this.formatLog('ERROR', message, data, error), 'error');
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

