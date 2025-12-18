/**
 * LoadingState Component
 * Consistent loading indicator across the app
 */

import React from 'react';
import './LoadingState.css';

function LoadingState({ message = 'Loading...', size = 'medium' }) {
  return (
    <div className={`loading-state loading-state-${size}`}>
      <div className="loading-spinner">
        <div className="spinner-ring"></div>
        <div className="spinner-ring"></div>
        <div className="spinner-ring"></div>
      </div>
      <p className="loading-message">{message}</p>
    </div>
  );
}

export default LoadingState;

