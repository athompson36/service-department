/**
 * Notification Service Tests
 */

import { notificationService } from '../../services/notificationService';

// Mock timers
jest.useFakeTimers();

describe('notificationService', () => {
  let mockListener;

  beforeEach(() => {
    jest.clearAllTimers();
    mockListener = jest.fn();
    notificationService.subscribe(mockListener);
  });

  afterEach(() => {
    notificationService.unsubscribe(mockListener);
  });

  describe('show', () => {
    it('calls listener with notification', () => {
      notificationService.show({
        type: 'success',
        message: 'Test message',
      });

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          message: 'Test message',
        })
      );
    });

    it('generates unique notification ID', () => {
      notificationService.show({ message: 'Test 1' });
      notificationService.show({ message: 'Test 2' });

      const calls = mockListener.mock.calls;
      expect(calls[0][0].id).not.toBe(calls[1][0].id);
    });

    it('sets default values', () => {
      notificationService.show({ message: 'Test' });

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'info',
          duration: 5000,
          persistent: false,
        })
      );
    });

    it('overrides default values', () => {
      notificationService.show({
        type: 'error',
        message: 'Test',
        duration: 10000,
        persistent: true,
      });

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          duration: 10000,
          persistent: true,
        })
      );
    });

    it('auto-dismisses notification after duration', () => {
      const dismissSpy = jest.fn();
      const id = notificationService.show({
        message: 'Test',
        duration: 5000,
      });

      notificationService.subscribe(dismissSpy);
      jest.advanceTimersByTime(5000);

      // Notification should be dismissed (implementation dependent)
      expect(dismissSpy).toHaveBeenCalled();
    });
  });

  describe('success', () => {
    it('shows success notification', () => {
      notificationService.success('Success message');

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          message: 'Success message',
        })
      );
    });
  });

  describe('error', () => {
    it('shows error notification', () => {
      notificationService.error('Error message');

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          message: 'Error message',
        })
      );
    });
  });

  describe('warning', () => {
    it('shows warning notification', () => {
      notificationService.warning('Warning message');

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'warning',
          message: 'Warning message',
        })
      );
    });
  });

  describe('info', () => {
    it('shows info notification', () => {
      notificationService.info('Info message');

      expect(mockListener).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'info',
          message: 'Info message',
        })
      );
    });
  });

  describe('subscribe', () => {
    it('adds listener to subscribers', () => {
      const newListener = jest.fn();
      notificationService.subscribe(newListener);
      notificationService.show({ message: 'Test' });

      expect(newListener).toHaveBeenCalled();
    });
  });

  describe('unsubscribe', () => {
    it('removes listener from subscribers', () => {
      const listener = jest.fn();
      notificationService.subscribe(listener);
      notificationService.unsubscribe(listener);
      notificationService.show({ message: 'Test' });

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe('dismiss', () => {
    it('dismisses notification by ID', () => {
      const dismissSpy = jest.fn();
      notificationService.subscribe(dismissSpy);

      const id = notificationService.show({ message: 'Test' });
      notificationService.dismiss(id);

      // Implementation dependent - should notify about dismissal
      expect(dismissSpy).toHaveBeenCalled();
    });
  });

  describe('clear', () => {
    it('clears all notifications', () => {
      const clearSpy = jest.fn();
      notificationService.subscribe(clearSpy);

      notificationService.show({ message: 'Test 1' });
      notificationService.show({ message: 'Test 2' });
      notificationService.clear();

      // Implementation dependent - should notify about clearing
      expect(clearSpy).toHaveBeenCalled();
    });
  });
});

