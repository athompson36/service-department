/**
 * File Upload Progress Component
 * Displays upload progress with visual indicator
 */

import React from 'react';
import './FileUploadProgress.css';

function FileUploadProgress({ 
  fileName, 
  progress, 
  status = 'uploading', // 'uploading', 'success', 'error'
  error,
  onCancel 
}) {
  const getStatusIcon = () => {
    switch (status) {
      case 'success':
        return '✅';
      case 'error':
        return '❌';
      default:
        return '📤';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'success':
        return 'Upload complete';
      case 'error':
        return error || 'Upload failed';
      default:
        return `Uploading... ${Math.round(progress)}%`;
    }
  };

  return (
    <div className={`file-upload-progress ${status}`}>
      <div className="upload-header">
        <span className="upload-icon">{getStatusIcon()}</span>
        <div className="upload-info">
          <div className="upload-filename">{fileName}</div>
          <div className="upload-status">{getStatusText()}</div>
        </div>
        {status === 'uploading' && onCancel && (
          <button 
            className="cancel-upload-button" 
            onClick={onCancel}
            aria-label="Cancel upload"
          >
            ×
          </button>
        )}
      </div>
      
      {status === 'uploading' && (
        <div className="progress-bar-container">
          <div 
            className="progress-bar" 
            style={{ width: `${progress}%` }}
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div className="progress-bar-fill" />
          </div>
          <span className="progress-text">{Math.round(progress)}%</span>
        </div>
      )}
    </div>
  );
}

export default FileUploadProgress;

