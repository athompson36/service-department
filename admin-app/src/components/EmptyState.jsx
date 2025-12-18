/**
 * EmptyState Component
 * Consistent empty state display across the app
 */

import React from 'react';
import './EmptyState.css';

function EmptyState({ 
  icon = '📭',
  title = 'No items found',
  message,
  actionLabel,
  onAction,
  children
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3 className="empty-title">{title}</h3>
      {message && <p className="empty-message">{message}</p>}
      {children && <div className="empty-content">{children}</div>}
      {onAction && actionLabel && (
        <button 
          onClick={onAction} 
          className="glass-button glass-button-primary empty-action-button"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export default EmptyState;

