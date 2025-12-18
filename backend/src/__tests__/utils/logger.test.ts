/**
 * Logger Utility Tests
 */

import { Logger, LogLevel } from '../../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

jest.mock('fs');
jest.mock('path');

describe('Logger', () => {
  let logger: Logger;
  let consoleLogSpy: jest.SpyInstance;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    
    // Mock fs.existsSync and fs.mkdirSync
    (fs.existsSync as jest.Mock).mockReturnValue(true);
    (fs.mkdirSync as jest.Mock).mockImplementation();
    (fs.appendFileSync as jest.Mock).mockImplementation();
    
    // Mock path.join
    (path.join as jest.Mock).mockImplementation((...args) => args.join('/'));
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe('constructor', () => {
    it('should create logger with default settings', () => {
      logger = new Logger();
      expect(logger).toBeDefined();
    });

    it('should create logger with context', () => {
      logger = new Logger('TestContext');
      expect(logger).toBeDefined();
    });

    it('should respect LOG_LEVEL environment variable', () => {
      process.env.LOG_LEVEL = 'ERROR';
      logger = new Logger();
      expect(logger).toBeDefined();
      delete process.env.LOG_LEVEL;
    });
  });

  describe('debug', () => {
    it('should log debug message', () => {
      logger = new Logger('Test');
      logger.debug('Debug message');
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should not log if level is too high', () => {
      process.env.LOG_LEVEL = 'ERROR';
      logger = new Logger('Test');
      logger.debug('Debug message');
      
      expect(consoleLogSpy).not.toHaveBeenCalled();
      delete process.env.LOG_LEVEL;
    });
  });

  describe('info', () => {
    it('should log info message', () => {
      logger = new Logger('Test');
      logger.info('Info message');
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should log info with data', () => {
      logger = new Logger('Test');
      logger.info('Info message', { key: 'value' });
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe('warn', () => {
    it('should log warning message', () => {
      logger = new Logger('Test');
      logger.warn('Warning message');
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should log warning with data', () => {
      logger = new Logger('Test');
      logger.warn('Warning message', { key: 'value' });
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe('error', () => {
    it('should log error message', () => {
      logger = new Logger('Test');
      logger.error('Error message');
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should log error with Error object', () => {
      logger = new Logger('Test');
      const error = new Error('Test error');
      logger.error('Error message', error);
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it('should log error with data and Error object', () => {
      logger = new Logger('Test');
      const error = new Error('Test error');
      logger.error('Error message', error, { key: 'value' });
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe('withContext', () => {
    it('should create new logger with additional context', () => {
      logger = new Logger('Base');
      const contextualLogger = logger.withContext('Additional');
      
      expect(contextualLogger).toBeDefined();
      expect(contextualLogger).not.toBe(logger);
    });

    it('should preserve original context', () => {
      logger = new Logger('Base');
      const contextualLogger = logger.withContext('Additional');
      
      contextualLogger.info('Test message');
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe('file logging', () => {
    it('should write to file when enabled', () => {
      process.env.ENABLE_FILE_LOGGING = 'true';
      (fs.existsSync as jest.Mock).mockReturnValue(false);
      
      logger = new Logger('Test');
      logger.info('Test message');
      
      expect(fs.mkdirSync).toHaveBeenCalled();
      expect(fs.appendFileSync).toHaveBeenCalled();
      
      delete process.env.ENABLE_FILE_LOGGING;
    });

    it('should handle file logging errors gracefully', () => {
      process.env.ENABLE_FILE_LOGGING = 'true';
      (fs.existsSync as jest.Mock).mockReturnValue(false);
      (fs.mkdirSync as jest.Mock).mockImplementation(() => {
        throw new Error('Permission denied');
      });
      
      logger = new Logger('Test');
      logger.info('Test message');
      
      // Should still log to console even if file logging fails
      expect(consoleLogSpy).toHaveBeenCalled();
      
      delete process.env.ENABLE_FILE_LOGGING;
    });
  });
});

