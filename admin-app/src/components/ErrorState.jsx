/**
 * ErrorState Component
 * Consistent error display across the app
 */

import React from 'react';
import './ErrorState.css';

function ErrorState({ 
  title = 'Something went wrong', 
  message, 
  error,
  onRetry,
  retryLabel = 'Try Again'
}) {
  const displayMessage = message || error?.message || 'An unexpected error occurred. Please try again.';

  return (
    <div className="error-state">
      <div className="error-icon">⚠️</div>
      <h3 className="error-title">{title}</h3>
      <p className="error-message">{displayMessage}</p>
      {error?.details && (
        <details className="error-details">
          <summary>Technical Details</summary>
          <pre>{JSON.stringify(error.details, null, 2)}</pre>
        </details>
      )}
      {onRetry && (
        <button 
          onClick={onRetry} 
          className="glass-button glass-button-primary error-retry-button"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export default ErrorState;

