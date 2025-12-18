/**
 * Endpoint Health Table Component
 * Displays API endpoint health metrics
 * 
 * @component
 * @param {Object} endpointHealth - Endpoint health data
 * @param {Function} getEndpointStatusColor - Function to get endpoint status color
 * @param {Function} getMethodColor - Function to get HTTP method color
 * @returns {React.ReactElement} Endpoint health table component
 */

import React from 'react';
import './EndpointHealthTable.css';

function EndpointHealthTable({ endpointHealth, getEndpointStatusColor, getMethodColor }) {
  if (!endpointHealth || !endpointHealth.data || endpointHealth.data.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '20px', textAlign: 'center', color: 'rgba(255, 255, 255, 0.7)' }}>
        {endpointHealth === null ? (
          'Loading endpoint health...'
        ) : (
          'No endpoint metrics available yet. Endpoints will appear here as they receive requests.'
        )}
      </div>
    );
  }

  return (
    <div className="endpoints-table-container">
      {endpointHealth.summary && (
        <div style={{ marginBottom: '12px', fontSize: '12px', color: 'rgba(255, 255, 255, 0.7)' }}>
          {endpointHealth.summary.withMetrics > 0 && (
            <span style={{ marginRight: '12px' }}>
              {endpointHealth.summary.withMetrics} with metrics
            </span>
          )}
          {endpointHealth.summary.withoutMetrics > 0 && (
            <span>
              {endpointHealth.summary.withoutMetrics} without metrics
            </span>
          )}
        </div>
      )}
      <table className="endpoints-table">
        <thead>
          <tr>
            <th>Endpoint</th>
            <th>Status</th>
            <th>Requests</th>
            <th>Response Time</th>
            <th>Error Rate</th>
          </tr>
        </thead>
        <tbody>
          {endpointHealth.data.map((endpoint, idx) => (
            <tr key={idx}>
              <td className="endpoint-path">
                <span className="method-badge" style={{ 
                  background: getMethodColor(endpoint.method),
                  marginRight: '8px'
                }}>
                  {endpoint.method || 'GET'}
                </span>
                <code>{endpoint.path || 'N/A'}</code>
              </td>
              <td className="endpoint-status">
                <span 
                  className="status-badge"
                  style={{ color: getEndpointStatusColor(endpoint.status) }}
                >
                  {endpoint.status === 'healthy' ? '✓' : endpoint.status === 'degraded' ? '⚠' : '✗'} {endpoint.status || 'unknown'}
                </span>
              </td>
              <td className="endpoint-metric">
                <div>
                  {endpoint.requestCount?.toLocaleString() || 0}
                  {endpoint.requestCount === 0 && (
                    <span style={{ color: '#8E8E93', fontSize: '11px', marginLeft: '4px', display: 'block' }}>(no requests)</span>
                  )}
                </div>
              </td>
              <td className="endpoint-metric">
                {endpoint.responseTime ? `${endpoint.responseTime.toFixed(0)}ms` : (endpoint.requestCount === 0 ? '—' : 'N/A')}
              </td>
              <td className="endpoint-metric">
                {endpoint.errorRate ? `${endpoint.errorRate.toFixed(1)}%` : (endpoint.requestCount === 0 ? '—' : '0%')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default EndpointHealthTable;

