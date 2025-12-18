/**
 * Backend Service Control Widget
 * Shows backend service status and provides control actions
 */

import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import logger from '../services/logger';
import './BackendServiceControl.css';

const log = logger.withContext('BackendServiceControl');

function BackendServiceControl({ apiKey }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  const loadStatus = useCallback(async () => {
    try {
      const data = await apiService.getBackendServiceStatus();
      setStatus(data);
    } catch (error) {
      log.error('Error loading backend status', error);
      setStatus({ status: 'unknown', running: false, error: error.message });
    }
  }, []);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
      loadStatus();
      const interval = setInterval(loadStatus, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [apiKey, loadStatus]);

  const handleAction = async (action) => {
    if (!window.confirm(`Are you sure you want to ${action} the backend service?`)) {
      return;
    }

    setActionLoading(action);
    try {
      let result;
      switch (action) {
        case 'restart':
          result = await apiService.restartBackendService();
          notificationService.showNotification('Backend service restart initiated', 'info');
          break;
        case 'stop':
          result = await apiService.stopBackendService();
          notificationService.showNotification('Backend service stopped', 'warning');
          break;
        case 'fix':
          result = await apiService.fixBackendService();
          notificationService.showNotification('Backend service fix initiated', 'info');
          break;
        default:
          return;
      }

      // Wait a bit then refresh status
      setTimeout(() => {
        loadStatus();
        setActionLoading(null);
      }, 3000);
    } catch (error) {
      log.error(`Error ${action}ing backend`, error);
      notificationService.showNotification(
        `Failed to ${action} backend: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
      setActionLoading(null);
    }
  };

  const getStatusColor = () => {
    if (!status) return '#666';
    if (status.status === 'running' && status.healthy) return '#34C759';
    if (status.status === 'running' && !status.healthy) return '#FF9500';
    if (status.status === 'stopped') return '#FF3B30';
    return '#666';
  };

  const getStatusText = () => {
    if (!status) return 'Checking...';
    if (status.status === 'running' && status.healthy) return 'Running';
    if (status.status === 'running' && !status.healthy) return 'Degraded';
    if (status.status === 'stopped') return 'Stopped';
    return 'Unknown';
  };

  return (
    <div className="backend-service-control">
      <div className="service-status-header">
        <div className="status-indicator-wrapper">
          <div 
            className="status-dot" 
            style={{ backgroundColor: getStatusColor() }}
          ></div>
          <div className="status-text">
            <div className="status-label">Backend Service</div>
            <div className="status-value">{getStatusText()}</div>
          </div>
        </div>
        {status && (
          <div className="status-details">
            {status.uptime && (
              <div className="detail-item">
                <span className="detail-label">Uptime:</span>
                <span className="detail-value">{status.uptime}</span>
              </div>
            )}
            {status.version && (
              <div className="detail-item">
                <span className="detail-label">Version:</span>
                <span className="detail-value">{status.version}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="service-actions">
        <button
          className="action-button action-restart"
          onClick={() => handleAction('restart')}
          disabled={actionLoading !== null}
          title="Restart the backend service"
        >
          {actionLoading === 'restart' ? '⏳' : '🔄'} Restart
        </button>
        <button
          className="action-button action-stop"
          onClick={() => handleAction('stop')}
          disabled={actionLoading !== null || status?.status === 'stopped'}
          title="Stop the backend service"
        >
          {actionLoading === 'stop' ? '⏳' : '⏹️'} Stop
        </button>
        <button
          className="action-button action-fix"
          onClick={() => handleAction('fix')}
          disabled={actionLoading !== null}
          title="Fix backend service (restart + health check)"
        >
          {actionLoading === 'fix' ? '⏳' : '🔧'} Fix
        </button>
      </div>

      {status?.error && (
        <div className="error-message">
          ⚠️ {status.error}
        </div>
      )}

      {loading && (
        <div className="loading-indicator">Loading status...</div>
      )}
    </div>
  );
}

export default BackendServiceControl;






