/**
 * Health Page
 * Detailed health monitoring and metrics
 */

import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './HealthPage.css';

const log = logger.withContext('HealthPage');

function HealthPage({ apiKey }) {
  const [health, setHealth] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEndpoint, setSelectedEndpoint] = useState(null);

  const loadHealthData = useCallback(async () => {
    try {
      const [healthData, endpointsData] = await Promise.all([
        apiService.getSystemHealth(),
        apiService.getEndpointHealth(),
      ]);

      setHealth(healthData);
      setEndpoints(endpointsData.data || []);
      setLoading(false);
    } catch (error) {
      handleApiError(error, 'Loading health data');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadHealthData();
    const interval = setInterval(loadHealthData, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [apiKey, loadHealthData]);

  if (loading) {
    return <div className="page-loading">Loading health data...</div>;
  }

  return (
    <div className="health-page">
      <div className="page-header">
        <h1>Health Monitor</h1>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <button
            className="glass-button glass-button-secondary"
            onClick={async () => {
              if (window.confirm('Reset all health metrics? This will clear historical data and start fresh.')) {
                try {
                  await apiService.resetHealthMetrics();
                  alert('Metrics reset successfully! Refreshing...');
                  loadHealthData();
                } catch (error) {
                  alert('Error resetting metrics: ' + (error.response?.data?.error?.message || error.message));
                }
              }
            }}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            Reset Metrics
          </button>
          <div className="refresh-indicator">
            <span className="status-dot"></span>
            Live
          </div>
        </div>
      </div>

      {/* System Overview */}
      <div className="health-overview">
        <div className="overview-card">
          <h3>System Status</h3>
          <div className={`status-indicator status-${health?.overall}`}>
            {health?.overall || 'Unknown'}
          </div>
          <p>Uptime: {((health?.uptime || 0) / 3600000).toFixed(2)} hours</p>
        </div>

        <div className="overview-card">
          <h3>Database</h3>
          <div className={`status-indicator status-${health?.database?.status}`}>
            {health?.database?.status || 'Unknown'}
          </div>
          <p>Response: {health?.database?.responseTime?.toFixed(0)}ms</p>
          <p>Connections: {health?.database?.connectionCount}</p>
          {health?.database?.poolStats && (
            <>
              <p>Pool: {health.database.poolStats.active}/{health.database.poolStats.total} active</p>
              <p>Usage: {health.database.poolStats.usagePercentage.toFixed(1)}%</p>
            </>
          )}
        </div>

        <div className="overview-card">
          <h3>Memory</h3>
          <div className="memory-bar">
            <div 
              className="memory-fill"
              style={{ width: `${health?.memory?.percentage || 0}%` }}
            ></div>
          </div>
          <p>{health?.memory?.percentage?.toFixed(1)}% used</p>
          <p>{((health?.memory?.used || 0) / 1024 / 1024).toFixed(0)}MB / {((health?.memory?.total || 0) / 1024 / 1024).toFixed(0)}MB</p>
        </div>
      </div>

      {/* Endpoints List */}
      <div className="endpoints-section">
        <h2>All Endpoints</h2>
        <div className="endpoints-grid">
          {endpoints.map((endpoint, index) => (
            <div 
              key={index}
              className={`endpoint-card status-${endpoint.status}`}
              onClick={() => setSelectedEndpoint(endpoint)}
            >
              <div className="endpoint-header">
                <span className={`method-badge method-${endpoint.method.toLowerCase()}`}>
                  {endpoint.method}
                </span>
                <span className={`status-badge status-${endpoint.status}`}>
                  {endpoint.status}
                </span>
              </div>
              <div className="endpoint-path">{endpoint.path}</div>
              <div className="endpoint-metrics">
                <div className="metric">
                  <span className="metric-label">Requests</span>
                  <span className="metric-value">{endpoint.requestCount.toLocaleString()}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Response</span>
                  <span className="metric-value">{endpoint.responseTime.toFixed(0)}ms</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Success</span>
                  <span className="metric-value">{endpoint.successRate.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Endpoint Detail Modal */}
      {selectedEndpoint && (
        <div className="modal-overlay" onClick={() => setSelectedEndpoint(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedEndpoint.method} {selectedEndpoint.path}</h2>
              <button onClick={() => setSelectedEndpoint(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="detail-section">
                <h3>Status</h3>
                <p><strong>Status:</strong> <span className={`status-badge status-${selectedEndpoint.status}`}>{selectedEndpoint.status}</span></p>
                <p><strong>Last Checked:</strong> {new Date(selectedEndpoint.lastChecked).toLocaleString()}</p>
                {selectedEndpoint.lastError && (
                  <p><strong>Last Error:</strong> <span className="error-text">{selectedEndpoint.lastError}</span></p>
                )}
              </div>
              <div className="detail-section">
                <h3>Metrics</h3>
                <p><strong>Total Requests:</strong> {selectedEndpoint.requestCount.toLocaleString()}</p>
                <p><strong>Average Response Time:</strong> {selectedEndpoint.responseTime.toFixed(2)}ms</p>
                <p><strong>Success Rate:</strong> {selectedEndpoint.successRate.toFixed(2)}%</p>
                <p><strong>Error Rate:</strong> {selectedEndpoint.errorRate.toFixed(2)}%</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HealthPage;





 * Detailed health monitoring and metrics
 */

import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './HealthPage.css';

const log = logger.withContext('HealthPage');

function HealthPage({ apiKey }) {
  const [health, setHealth] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEndpoint, setSelectedEndpoint] = useState(null);

  const loadHealthData = useCallback(async () => {
    try {
      const [healthData, endpointsData] = await Promise.all([
        apiService.getSystemHealth(),
        apiService.getEndpointHealth(),
      ]);

      setHealth(healthData);
      setEndpoints(endpointsData.data || []);
      setLoading(false);
    } catch (error) {
      handleApiError(error, 'Loading health data');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadHealthData();
    const interval = setInterval(loadHealthData, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [apiKey, loadHealthData]);

  if (loading) {
    return <div className="page-loading">Loading health data...</div>;
  }

  return (
    <div className="health-page">
      <div className="page-header">
        <h1>Health Monitor</h1>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <button
            className="glass-button glass-button-secondary"
            onClick={async () => {
              if (window.confirm('Reset all health metrics? This will clear historical data and start fresh.')) {
                try {
                  await apiService.resetHealthMetrics();
                  alert('Metrics reset successfully! Refreshing...');
                  loadHealthData();
                } catch (error) {
                  alert('Error resetting metrics: ' + (error.response?.data?.error?.message || error.message));
                }
              }
            }}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            Reset Metrics
          </button>
          <div className="refresh-indicator">
            <span className="status-dot"></span>
            Live
          </div>
        </div>
      </div>

      {/* System Overview */}
      <div className="health-overview">
        <div className="overview-card">
          <h3>System Status</h3>
          <div className={`status-indicator status-${health?.overall}`}>
            {health?.overall || 'Unknown'}
          </div>
          <p>Uptime: {((health?.uptime || 0) / 3600000).toFixed(2)} hours</p>
        </div>

        <div className="overview-card">
          <h3>Database</h3>
          <div className={`status-indicator status-${health?.database?.status}`}>
            {health?.database?.status || 'Unknown'}
          </div>
          <p>Response: {health?.database?.responseTime?.toFixed(0)}ms</p>
          <p>Connections: {health?.database?.connectionCount}</p>
          {health?.database?.poolStats && (
            <>
              <p>Pool: {health.database.poolStats.active}/{health.database.poolStats.total} active</p>
              <p>Usage: {health.database.poolStats.usagePercentage.toFixed(1)}%</p>
            </>
          )}
        </div>

        <div className="overview-card">
          <h3>Memory</h3>
          <div className="memory-bar">
            <div 
              className="memory-fill"
              style={{ width: `${health?.memory?.percentage || 0}%` }}
            ></div>
          </div>
          <p>{health?.memory?.percentage?.toFixed(1)}% used</p>
          <p>{((health?.memory?.used || 0) / 1024 / 1024).toFixed(0)}MB / {((health?.memory?.total || 0) / 1024 / 1024).toFixed(0)}MB</p>
        </div>
      </div>

      {/* Endpoints List */}
      <div className="endpoints-section">
        <h2>All Endpoints</h2>
        <div className="endpoints-grid">
          {endpoints.map((endpoint, index) => (
            <div 
              key={index}
              className={`endpoint-card status-${endpoint.status}`}
              onClick={() => setSelectedEndpoint(endpoint)}
            >
              <div className="endpoint-header">
                <span className={`method-badge method-${endpoint.method.toLowerCase()}`}>
                  {endpoint.method}
                </span>
                <span className={`status-badge status-${endpoint.status}`}>
                  {endpoint.status}
                </span>
              </div>
              <div className="endpoint-path">{endpoint.path}</div>
              <div className="endpoint-metrics">
                <div className="metric">
                  <span className="metric-label">Requests</span>
                  <span className="metric-value">{endpoint.requestCount.toLocaleString()}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Response</span>
                  <span className="metric-value">{endpoint.responseTime.toFixed(0)}ms</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Success</span>
                  <span className="metric-value">{endpoint.successRate.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Endpoint Detail Modal */}
      {selectedEndpoint && (
        <div className="modal-overlay" onClick={() => setSelectedEndpoint(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedEndpoint.method} {selectedEndpoint.path}</h2>
              <button onClick={() => setSelectedEndpoint(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="detail-section">
                <h3>Status</h3>
                <p><strong>Status:</strong> <span className={`status-badge status-${selectedEndpoint.status}`}>{selectedEndpoint.status}</span></p>
                <p><strong>Last Checked:</strong> {new Date(selectedEndpoint.lastChecked).toLocaleString()}</p>
                {selectedEndpoint.lastError && (
                  <p><strong>Last Error:</strong> <span className="error-text">{selectedEndpoint.lastError}</span></p>
                )}
              </div>
              <div className="detail-section">
                <h3>Metrics</h3>
                <p><strong>Total Requests:</strong> {selectedEndpoint.requestCount.toLocaleString()}</p>
                <p><strong>Average Response Time:</strong> {selectedEndpoint.responseTime.toFixed(2)}ms</p>
                <p><strong>Success Rate:</strong> {selectedEndpoint.successRate.toFixed(2)}%</p>
                <p><strong>Error Rate:</strong> {selectedEndpoint.errorRate.toFixed(2)}%</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HealthPage;



