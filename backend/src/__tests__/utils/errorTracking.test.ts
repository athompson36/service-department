/**
 * Error Tracking Utility Tests
 */

import * as Sentry from '@sentry/node';
import {
  initializeErrorTracking,
  captureException,
  captureMessage,
  setUserContext,
  addBreadcrumb,
} from '../../utils/errorTracking';
import { AppError } from '../../utils/errors';

jest.mock('@sentry/node');
jest.mock('../../utils/logger', () => ({
  logger: {
    withContext: jest.fn().mockReturnValue({
      warn: jest.fn(),
      info: jest.fn(),
      error: jest.fn(),
    }),
  },
}));

describe('ErrorTracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset initialization state
    delete (process.env as any).SENTRY_DSN;
  });

  describe('initializeErrorTracking', () => {
    it('should initialize Sentry when DSN is provided', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      process.env.NODE_ENV = 'development';

      initializeErrorTracking();

      expect(Sentry.init).toHaveBeenCalled();
    });

    it('should not initialize when DSN is missing', () => {
      delete process.env.SENTRY_DSN;

      initializeErrorTracking();

      expect(Sentry.init).not.toHaveBeenCalled();
    });

    it('should not initialize twice', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';

      initializeErrorTracking();
      initializeErrorTracking();

      expect(Sentry.init).toHaveBeenCalledTimes(1);
    });

    it('should handle initialization errors gracefully', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      (Sentry.init as jest.Mock).mockImplementation(() => {
        throw new Error('Init failed');
      });

      expect(() => initializeErrorTracking()).not.toThrow();
    });
  });

  describe('captureException', () => {
    it('should capture exception when initialized', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      const error = new Error('Test error');
      captureException(error);

      expect(Sentry.captureException).toHaveBeenCalledWith(error);
    });

    it('should not capture when not initialized', () => {
      const error = new Error('Test error');
      captureException(error);

      expect(Sentry.captureException).not.toHaveBeenCalled();
    });

    it('should capture exception with context', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      const error = new Error('Test error');
      captureException(error, { userId: '123', action: 'test' });

      expect(Sentry.setContext).toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalled();
    });

    it('should handle capture errors gracefully', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();
      (Sentry.captureException as jest.Mock).mockImplementation(() => {
        throw new Error('Capture failed');
      });

      const error = new Error('Test error');
      expect(() => captureException(error)).not.toThrow();
    });
  });

  describe('captureMessage', () => {
    it('should capture message when initialized', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      captureMessage('Test message', 'info');

      expect(Sentry.captureMessage).toHaveBeenCalledWith('Test message', 'info');
    });

    it('should not capture when not initialized', () => {
      captureMessage('Test message');

      expect(Sentry.captureMessage).not.toHaveBeenCalled();
    });

    it('should capture message with context', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      captureMessage('Test message', 'warning', { key: 'value' });

      expect(Sentry.setContext).toHaveBeenCalled();
      expect(Sentry.captureMessage).toHaveBeenCalled();
    });
  });

  describe('setUserContext', () => {
    it('should set user context when initialized', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      setUserContext({ id: '123', email: 'test@example.com' });

      expect(Sentry.setUser).toHaveBeenCalledWith({
        id: '123',
        email: 'test@example.com',
      });
    });

    it('should not set context when not initialized', () => {
      setUserContext({ id: '123' });

      expect(Sentry.setUser).not.toHaveBeenCalled();
    });
  });

  describe('addBreadcrumb', () => {
    it('should add breadcrumb when initialized', () => {
      process.env.SENTRY_DSN = 'https://test@sentry.io/123';
      initializeErrorTracking();

      addBreadcrumb({
        message: 'User action',
        category: 'user',
        level: 'info',
      });

      expect(Sentry.addBreadcrumb).toHaveBeenCalled();
    });

    it('should not add breadcrumb when not initialized', () => {
      addBreadcrumb({
        message: 'User action',
        category: 'user',
      });

      expect(Sentry.addBreadcrumb).not.toHaveBeenCalled();
    });
  });
});

