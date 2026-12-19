/**
 * Notification Container Component
 * Displays accessible app-wide toast notifications
 */

import React, { useState, useEffect } from 'react';
import { notificationService } from '../services/notificationService';
import './NotificationContainer.css';

function NotificationContainer() {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const unsubscribe = notificationService.subscribe((notification) => {
      if (notification.type === 'dismiss') {
        setNotifications(prev => prev.filter(n => n.id !== notification.id));
      } else if (notification.type === 'clear') {
        setNotifications([]);
      } else {
        setNotifications(prev => [...prev, notification]);
      }
    });

    return unsubscribe;
  }, []);

  const handleDismiss = (id) => {
    notificationService.dismiss(id);
  };

  return (
    <div
      className="notification-container"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      aria-atomic="false"
      data-testid="notification-container"
    >
      {notifications.map(notification => (
        <div
          key={notification.id}
          role={notification.type === 'error' ? 'alert' : 'status'}
          className={`notification notification-${notification.type}`}
          data-testid={`notification-${notification.type}`}
        >
          <div className="notification-content">
            {notification.title && (
              <div className="notification-title">{notification.title}</div>
            )}
            <div className="notification-message">{notification.message}</div>
          </div>
          <button
            type="button"
            className="notification-dismiss"
            aria-label="Dismiss notification"
            onClick={() => handleDismiss(notification.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export default NotificationContainer;
