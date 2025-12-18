/**
 * Notification Container Component
 * Displays app-wide notifications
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
    <div className="notification-container">
      {notifications.map(notification => (
        <div
          key={notification.id}
          className={`notification notification-${notification.type}`}
        >
          <div className="notification-content">
            {notification.title && (
              <div className="notification-title">{notification.title}</div>
            )}
            <div className="notification-message">{notification.message}</div>
          </div>
          <button
            className="notification-dismiss"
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






