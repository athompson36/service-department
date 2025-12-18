/**
 * Server Processes Table Component
 * Displays server process information
 * 
 * @component
 * @param {Object} serverProcesses - Server processes data
 * @returns {React.ReactElement} Server processes table component
 */

import React from 'react';
import './ServerProcessesTable.css';

function ServerProcessesTable({ serverProcesses }) {
  if (!serverProcesses || !serverProcesses.processes || serverProcesses.processes.length === 0) {
    return null;
  }

  return (
    <div className="processes-table-container">
      <table className="processes-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Name/ID</th>
            <th>Status</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {serverProcesses.processes.map((process, idx) => (
            <tr key={idx}>
              <td className="process-type">
                {process.type === 'docker' ? '🐳 Docker' : '⚙️ Process'}
              </td>
              <td className="process-name">
                {process.name || process.pid || process.id}
              </td>
              <td className="process-status">
                {process.status ? (
                  <span 
                    className="status-badge"
                    style={{ color: process.status === 'running' ? '#34C759' : '#FF3B30' }}
                  >
                    {process.status === 'running' ? '✓ Running' : '✗ Stopped'}
                  </span>
                ) : (
                  <span className="status-badge" style={{ color: '#666' }}>Active</span>
                )}
              </td>
              <td className="process-details">
                {process.type === 'docker' ? (
                  <div>
                    {process.image && <div><strong>Image:</strong> {process.image}</div>}
                    {process.ports && <div><strong>Ports:</strong> {process.ports}</div>}
                  </div>
                ) : (
                  <div>
                    {process.cpu && <div><strong>CPU:</strong> {process.cpu}%</div>}
                    {process.mem && <div><strong>Memory:</strong> {process.mem}%</div>}
                    {process.command && <div><strong>Command:</strong> <code style={{ fontSize: '0.85rem' }}>{process.command}</code></div>}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ServerProcessesTable;

