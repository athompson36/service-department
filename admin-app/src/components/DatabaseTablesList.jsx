/**
 * Database Tables List Component
 * Displays expandable list of database tables with actions
 * 
 * @component
 * @param {Object} dbStatus - Database status object
 * @param {Object} backupStatus - Backup status object
 * @param {boolean} expanded - Whether the list is expanded
 * @param {Function} onToggleExpanded - Callback to toggle expanded state
 * @param {Object} actionLoading - Loading states for actions
 * @param {Function} onRepair - Callback for repair action
 * @param {Function} onBackup - Callback for backup action
 * @param {Function} onRestore - Callback for restore action
 * @param {Function} onClear - Callback for clear action
 * @param {Function} getStatusColor - Function to get status color
 * @param {Function} getTableBackupStatus - Function to get table backup status
 * @param {Function} formatTableName - Function to format table name
 * @returns {React.ReactElement} Database tables list component
 */

import React from 'react';
import './DatabaseTablesList.css';

function DatabaseTablesList({
  dbStatus,
  backupStatus,
  expanded,
  onToggleExpanded,
  actionLoading,
  onRepair,
  onBackup,
  onRestore,
  onClear,
  getStatusColor,
  getTableBackupStatus,
  formatTableName,
}) {
  const totalRecords = dbStatus?.tables?.reduce((sum, table) => sum + (table.count || 0), 0) || 0;

  return (
    <div className={`database-tables ${expanded ? 'expanded' : 'collapsed'}`}>
      <div 
        className="database-tables-header"
        onClick={onToggleExpanded}
        style={{ cursor: 'pointer' }}
      >
        <h3>Database Tables</h3>
        <div className="tables-summary">
          <span className="summary-item">
            <strong>{dbStatus?.tables?.length || 0}</strong> tables
          </span>
          <span className="summary-item">
            <strong>{totalRecords?.toLocaleString() || 0}</strong> total records
          </span>
          <span className="summary-item">
            Status: <strong style={{ color: getStatusColor(dbStatus?.overall) }}>
              {dbStatus?.overall?.toUpperCase() || 'UNKNOWN'}
            </strong>
          </span>
        </div>
        <button 
          className="expand-toggle"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpanded();
          }}
        >
          {expanded ? '▼' : '▶'}
        </button>
      </div>
      
      {expanded && (
        <div className="tables-table-container">
          <table className="tables-table">
            <thead>
              <tr>
                <th>Table Name</th>
                <th>Status</th>
                <th>Records</th>
                <th>Backup</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dbStatus?.tables?.map((table) => {
                const backupInfo = getTableBackupStatus(table.name);
                return (
                  <tr key={table.name}>
                    <td className="table-name-cell">
                      <strong>{formatTableName(table.name)}</strong>
                      {table.error && (
                        <div className="table-error-inline">{table.error}</div>
                      )}
                    </td>
                    <td className="table-status-cell">
                      <span 
                        className="status-indicator"
                        style={{ color: getStatusColor(table.status) }}
                      >
                        {table.status === 'ok' ? '✓' : '✗'} {table.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="table-count-cell">
                      {table.count?.toLocaleString() || 0}
                    </td>
                    <td className="table-backup-cell">
                      {backupInfo?.hasBackup ? (
                        <div className="backup-status">
                          <span 
                            className={`backup-indicator ${backupInfo.isCurrent ? 'current' : 'outdated'}`}
                            title={backupInfo.latestBackup ? `Backup from ${new Date(backupInfo.latestBackup.timestamp).toLocaleString()}` : ''}
                          >
                            {backupInfo.isCurrent ? '✓ Current' : '⚠ Outdated'}
                          </span>
                        </div>
                      ) : (
                        <span className="backup-indicator none">No backup</span>
                      )}
                    </td>
                    <td className="table-actions-cell">
                      <div className="table-actions-inline">
                        <button
                          className="glass-button-small glass-button-secondary"
                          onClick={() => onRepair(table.name)}
                          disabled={actionLoading[`repair-${table.name}`]}
                          title="Repair and optimize table"
                        >
                          {actionLoading[`repair-${table.name}`] ? '⏳' : '🔧'} Repair
                        </button>
                        <button
                          className="glass-button-small"
                          onClick={() => onBackup(table.name)}
                          disabled={actionLoading[`backup-${table.name}`]}
                          title="Backup table"
                          style={{ background: 'rgba(0, 122, 255, 0.2)', borderColor: 'rgba(0, 122, 255, 0.3)', color: '#007AFF' }}
                        >
                          {actionLoading[`backup-${table.name}`] ? '⏳' : '💾'} Backup
                        </button>
                        <button
                          className="glass-button-small"
                          onClick={() => onRestore(table.name)}
                          disabled={actionLoading[`restore-${table.name}`] || !backupInfo?.hasBackup}
                          title="Restore table from backup"
                          style={{ background: 'rgba(52, 199, 89, 0.2)', borderColor: 'rgba(52, 199, 89, 0.3)', color: '#34C759' }}
                        >
                          {actionLoading[`restore-${table.name}`] ? '⏳' : '📥'} Restore
                        </button>
                        <button
                          className="glass-button-small glass-button-danger"
                          onClick={() => onClear(table.name)}
                          disabled={actionLoading[`clear-${table.name}`] || table.count === 0}
                          title="Clear all records from table"
                        >
                          {actionLoading[`clear-${table.name}`] ? '⏳' : '🗑️'} Clear
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default DatabaseTablesList;

