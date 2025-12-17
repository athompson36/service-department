/**
 * Notification Service
 * Manages app-wide notifications
 */

let notificationListeners = [];

export const notificationService = {
  /**
   * Show a notification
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
   */
  dismiss(id) {
    notificationListeners.forEach(listener => {
      listener({ id, type: 'dismiss' });
    });
  },

  /**
   * Subscribe to notifications
   */
  subscribe(listener) {
    notificationListeners.push(listener);
    return () => {
      notificationListeners = notificationListeners.filter(l => l !== listener);
    };
  },

  /**
   * Convenience methods
   */
  success(message, options = {}) {
    return this.show({ type: 'success', message, ...options });
  },

  error(message, options = {}) {
    return this.show({ type: 'error', message, persistent: true, ...options });
  },

  warning(message, options = {}) {
    return this.show({ type: 'warning', message, ...options });
  },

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


