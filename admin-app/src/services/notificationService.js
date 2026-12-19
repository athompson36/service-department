/**
 * Notification Service
 * Manages app-wide notifications
 * 
 * @module services/notificationService
 * @description Provides a centralized notification system with support for
 * different notification types (success, error, warning, info) and automatic
 * dismissal. Notifications are displayed via the NotificationContainer component.
 * 
 * @example
 * import { notificationService } from './services/notificationService';
 * 
 * notificationService.success('Operation completed successfully');
 * notificationService.error('Something went wrong');
 */

let notificationListeners = [];

export const notificationService = {
  /**
   * Show a notification
   * @param {Object} notification - Notification object with type, message, etc.
   * @param {string} notification.type - Notification type: 'info', 'success', 'warning', 'error'
   * @param {string} notification.message - Notification message
   * @param {string} [notification.title] - Optional title
   * @param {number} [notification.duration] - Auto-dismiss duration in ms (default: 5000)
   * @param {boolean} [notification.persistent] - If true, notification won't auto-dismiss
   * @returns {string} Notification ID
   */
  show(notification) {
    const id = `notification-${Date.now()}-${Math.random()}`;
    const fullNotification = {
      id,
      type: 'info', // info, success, warning, error
      title: '',
      message: '',
      duration: 5000, // Auto-dismiss after 5 seconds
      persistent: false, // Don't auto-dismiss
      ...notification,
      timestamp: new Date(),
    };

    // Notify all listeners
    notificationListeners.forEach(listener => {
      listener(fullNotification);
    });

    // Auto-dismiss if not persistent
    if (!fullNotification.persistent && fullNotification.duration > 0) {
      setTimeout(() => {
        this.dismiss(id);
      }, fullNotification.duration);
    }

    return id;
  },

  /**
   * Dismiss a notification
   * @param {string} id - Notification ID to dismiss
   */
  dismiss(id) {
    notificationListeners.forEach(listener => {
      listener({ id, type: 'dismiss' });
    });
  },

  clear() {
    notificationListeners.forEach(listener => {
      listener({ type: 'clear' });
    });
  },

  unsubscribe(listener) {
    notificationListeners = notificationListeners.filter(l => l !== listener);
  },

  /**
   * Subscribe to notifications
   * @param {Function} listener - Callback function that receives notification objects
   * @returns {Function} Unsubscribe function
   */
  subscribe(listener) {
    notificationListeners.push(listener);
    return () => {
      notificationListeners = notificationListeners.filter(l => l !== listener);
    };
  },

  /**
   * Show a success notification
   * @param {string} message - Success message
   * @param {Object} [options={}] - Additional notification options
   * @returns {string} Notification ID
   */
  success(message, options = {}) {
    return this.show({ type: 'success', message, ...options });
  },

  /**
   * Show an error notification (persistent by default)
   * @param {string} message - Error message
   * @param {Object} [options={}] - Additional notification options
   * @returns {string} Notification ID
   */
  error(message, options = {}) {
    return this.show({ type: 'error', message, persistent: true, ...options });
  },

  /**
   * Show a warning notification
   * @param {string} message - Warning message
   * @param {Object} [options={}] - Additional notification options
   * @returns {string} Notification ID
   */
  warning(message, options = {}) {
    return this.show({ type: 'warning', message, ...options });
  },

  /**
   * Show an info notification
   * @param {string} message - Info message
   * @param {Object} [options={}] - Additional notification options
   * @returns {string} Notification ID
   */
  info(message, options = {}) {
    return this.show({ type: 'info', message, ...options });
  },

  /**
   * Legacy compatibility method
   * @deprecated Use success(), error(), warning(), or info() instead
   */
  showNotification(message, type = 'info', options = {}) {
    return this[type](message, options);
  },
};


