/**
 * System Utilities Page
 * Database maintenance and system utilities
 */

import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './SystemUtilitiesPage.css';

const log = logger.withContext('SystemUtilities');

function SystemUtilitiesPage({ apiKey }) {
  const [dbStatus, setDbStatus] = useState(null);
  const [backupStatus, setBackupStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearTarget, setClearTarget] = useState(null);
  const [clearConfirmText, setClearConfirmText] = useState('');
  const [tablesExpanded, setTablesExpanded] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoreConfirmText, setRestoreConfirmText] = useState('');
  const [servicesExpanded, setServicesExpanded] = useState(false);
  const [serviceStatus, setServiceStatus] = useState(null);
  const [endpointHealth, setEndpointHealth] = useState(null);
  const [serverProcesses, setServerProcesses] = useState(null);

  // Memoize load functions to prevent unnecessary re-renders
  const loadDatabaseStatus = useCallback(async () => {
    try {
      setLoading(true);
      log.debug('Loading database status...');
      const status = await apiService.getDatabaseStatus();
      log.debug('Database status received:', status);
      setDbStatus(status);
    } catch (error) {
      handleApiError(error, 'Loading database status');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBackupStatus = useCallback(async () => {
    try {
      const status = await apiService.getBackupStatus();
      setBackupStatus(status);
    } catch (error) {
      log.error('Error loading backup status', error);
    }
  }, []);

  const loadServiceStatus = useCallback(async () => {
    try {
      const status = await apiService.getBackendServiceStatus();
      setServiceStatus(status);
    } catch (error) {
      log.error('Error loading service status', error);
      setServiceStatus({ status: 'unknown', running: false, healthy: false, error: error.message });
    }
  }, []);

  const loadEndpointHealth = useCallback(async () => {
    try {
      log.debug('Loading endpoint health...');
      // Request all endpoints including those without metrics
      const health = await apiService.getEndpointHealth(true);
      log.debug('Endpoint health received:', health);
      setEndpointHealth(health);
    } catch (error) {
      handleApiError(error, 'Loading endpoint health');
    }
  }, []);

  const loadServerProcesses = useCallback(async () => {
    try {
      const processes = await apiService.getServerProcesses();
      setServerProcesses(processes);
    } catch (error) {
      log.error('Error loading server processes', error);
    }
  }, []);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadDatabaseStatus();
    loadBackupStatus();
    loadServiceStatus();
    loadEndpointHealth();
    loadServerProcesses();
  }, [apiKey, loadDatabaseStatus, loadBackupStatus, loadServiceStatus, loadEndpointHealth, loadServerProcesses]);

  // Separate effect for interval to properly handle dependencies
  useEffect(() => {
    // Refresh service status every 10 seconds
    const interval = setInterval(() => {
      loadServiceStatus();
      if (servicesExpanded) {
        loadEndpointHealth();
        loadServerProcesses();
      }
    }, 10000);
    
    // Cleanup interval on unmount or when dependencies change
    return () => {
      clearInterval(interval);
    };
  }, [servicesExpanded, loadServiceStatus, loadEndpointHealth, loadServerProcesses]);


  const handleRepair = async (tableName) => {
    if (!window.confirm(`Are you sure you want to repair the ${tableName} table?`)) {
      return;
    }

    try {
      setActionLoading({ ...actionLoading, [`repair-${tableName}`]: true });
      const result = await apiService.repairDatabaseTable(tableName);
      notificationService.showNotification(
        result.data?.message || `Table ${tableName} repaired successfully`,
        'success'
      );
      await loadDatabaseStatus();
    } catch (error) {
      handleApiError(error, `Repairing table ${tableName}`);
      notificationService.showNotification(
        `Failed to repair table: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading({ ...actionLoading, [`repair-${tableName}`]: false });
    }
  };

  const handleClearClick = (tableName) => {
    log.debug('Clear button clicked for table:', tableName);
    const count = dbStatus?.tables?.find(t => t.name === tableName)?.count || 0;
    log.debug('Table count:', count);
    
    if (count === 0) {
      notificationService.showNotification(
        `Table ${tableName} is already empty`,
        'info'
      );
      return;
    }

    const isCritical = ['user', 'apiKey'].includes(tableName);
    const target = { name: tableName, count, isCritical };
    log.debug('Setting clear target:', target);
    setClearTarget(target);
    setClearConfirmText('');
    setShowClearConfirm(true);
    log.debug('Modal should now be visible');
  };

  const handleClearConfirm = async () => {
    if (!clearTarget) return;

    const { name: tableName, isCritical } = clearTarget;

    // Validate confirmation text
    if (clearConfirmText !== 'DELETE') {
      notificationService.showNotification(
        'Please type "DELETE" exactly to confirm',
        'error'
      );
      return;
    }

    if (isCritical && clearConfirmText !== 'DELETE') {
      // For critical tables, we'll handle FORCE in the backend
      notificationService.showNotification(
        'Critical tables require additional confirmation',
        'error'
      );
      return;
    }

    setShowClearConfirm(false);
    const loadingKey = `clear-${tableName}`;
    
    try {
      setActionLoading(prev => ({ ...prev, [loadingKey]: true }));
      log.debug('Clearing table:', tableName, 'isCritical:', isCritical);
      
      const result = await apiService.clearDatabaseTable(tableName, isCritical);
      log.debug('Clear result:', result);
      
      if (result.success === false) {
        throw new Error(result.error?.message || 'Clear operation failed');
      }
      
      const message = result.data?.message 
        || result.message 
        || `Cleared ${result.data?.recordsDeleted || 0} records from ${tableName}`;
      
      notificationService.showNotification(
        `✅ ${message}`,
        'success'
      );
      
      // Reload status immediately and again after a delay
      loadDatabaseStatus();
      setTimeout(() => {
        loadDatabaseStatus();
      }, 1000);
    } catch (error) {
      handleApiError(error, `Clearing table ${tableName}`);
      if (error.response?.data) {
        if (error.response.data.error) {
          errorMessage = error.response.data.error.message || error.response.data.error.code || errorMessage;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      notificationService.showNotification(
        `❌ ${errorMessage}`,
        'error'
      );
    } finally {
      setActionLoading(prev => ({ ...prev, [loadingKey]: false }));
      setClearTarget(null);
      setClearConfirmText('');
    }
  };

  const handleOptimize = async () => {
    if (!window.confirm('Are you sure you want to optimize the entire database? This may take a few moments.')) {
      return;
    }

    try {
      setActionLoading({ ...actionLoading, optimize: true });
      const result = await apiService.optimizeDatabase();
      notificationService.showNotification(
        result.data?.message || 'Database optimized successfully',
        'success'
      );
      await loadDatabaseStatus();
    } catch (error) {
      handleApiError(error, 'Optimizing database');
      notificationService.showNotification(
        `Failed to optimize database: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading({ ...actionLoading, optimize: false });
    }
  };

  const handleBackupTable = async (tableName) => {
    try {
      setActionLoading(prev => ({ ...prev, [`backup-${tableName}`]: true }));
      const result = await apiService.backupTable(tableName);
      notificationService.showNotification(
        `✅ Backup created: ${result.data?.backupFile || tableName}`,
        'success'
      );
      await loadBackupStatus();
    } catch (error) {
      handleApiError(error, `Backing up table ${tableName}`);
      notificationService.showNotification(
        `Failed to backup table: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading(prev => ({ ...prev, [`backup-${tableName}`]: false }));
    }
  };

  const handleRestoreTable = (tableName) => {
    const tableBackup = backupStatus?.tables?.find(t => t.table === tableName);
    if (!tableBackup || !tableBackup.hasBackup) {
      notificationService.showNotification(
        `No backup found for table ${tableName}`,
        'error'
      );
      return;
    }

    setRestoreTarget({
      type: 'table',
      name: tableName,
      backupFile: tableBackup.latestBackup.filename,
    });
    setRestoreConfirmText('');
    setShowRestoreModal(true);
  };

  const handleRestoreConfirm = async () => {
    if (!restoreTarget) return;

    try {
      setActionLoading(prev => ({ ...prev, [`restore-${restoreTarget.name}`]: true }));
      
      if (restoreTarget.type === 'table') {
        await apiService.restoreTable(restoreTarget.name, restoreTarget.backupFile);
        notificationService.showNotification(
          `✅ Table ${restoreTarget.name} restored successfully`,
          'success'
        );
      } else {
        await apiService.restoreFullDatabase(restoreTarget.backupFile);
        notificationService.showNotification(
          '✅ Full database restored successfully',
          'success'
        );
      }
      
      setShowRestoreModal(false);
      setRestoreTarget(null);
      setRestoreConfirmText('');
      await loadDatabaseStatus();
      await loadBackupStatus();
    } catch (error) {
      handleApiError(error, `Restoring ${restoreTarget.type}`);
      notificationService.showNotification(
        `Failed to restore: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading(prev => ({ ...prev, [`restore-${restoreTarget?.name}`]: false }));
    }
  };

  const handleBackupFull = async () => {
    if (!window.confirm('Are you sure you want to backup the entire database? This may take a few minutes.')) {
      return;
    }

    try {
      setActionLoading(prev => ({ ...prev, 'backup-full': true }));
      const result = await apiService.backupFullDatabase();
      notificationService.showNotification(
        `✅ Full database backup created: ${result.data?.backupFile}`,
        'success'
      );
      await loadBackupStatus();
    } catch (error) {
      handleApiError(error, 'Backing up database');
      notificationService.showNotification(
        `Failed to backup database: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading(prev => ({ ...prev, 'backup-full': false }));
    }
  };

  const handleRestoreFull = () => {
    if (!backupStatus?.fullDatabase?.hasBackup) {
      notificationService.showNotification(
        'No full database backup found',
        'error'
      );
      return;
    }

    setRestoreTarget({
      type: 'full',
      name: 'full database',
      backupFile: backupStatus.fullDatabase.latestBackup.filename,
    });
    setRestoreConfirmText('');
    setShowRestoreModal(true);
  };

  const getTableBackupStatus = (tableName) => {
    return backupStatus?.tables?.find(t => t.table === tableName);
  };

  const getServiceStatusColor = (status, healthy) => {
    if (!status) return '#666';
    if (status === 'running' && healthy) return '#34C759';
    if (status === 'running' && !healthy) return '#FF9500';
    if (status === 'stopped') return '#FF3B30';
    return '#666';
  };

  const getServiceStatusText = (status, healthy) => {
    if (!status) return 'Checking...';
    if (status === 'running' && healthy) return 'Running';
    if (status === 'running' && !healthy) return 'Degraded';
    if (status === 'stopped') return 'Stopped';
    return 'Unknown';
  };

  const getEndpointStatusColor = (status) => {
    switch (status) {
      case 'healthy':
        return '#34C759';
      case 'degraded':
        return '#FF9500';
      case 'down':
        return '#FF3B30';
      default:
        return '#666';
    }
  };

  const getMethodColor = (method) => {
    switch (method?.toUpperCase()) {
      case 'GET':
        return 'rgba(52, 199, 89, 0.3)';
      case 'POST':
        return 'rgba(0, 122, 255, 0.3)';
      case 'PUT':
        return 'rgba(255, 149, 0, 0.3)';
      case 'DELETE':
        return 'rgba(255, 59, 48, 0.3)';
      default:
        return 'rgba(142, 142, 147, 0.3)';
    }
  };

  const handleServiceAction = async (action) => {
    if (!window.confirm(`Are you sure you want to ${action} the backend service?`)) {
      return;
    }

    setActionLoading(prev => ({ ...prev, [`service-${action}`]: true }));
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
        loadServiceStatus();
        setActionLoading(prev => ({ ...prev, [`service-${action}`]: false }));
      }, 3000);
    } catch (error) {
      handleApiError(error, `${action} backend service`);
      notificationService.showNotification(
        `Failed to ${action} backend: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
      setActionLoading(prev => ({ ...prev, [`service-${action}`]: false }));
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ok':
        return '#4caf50';
      case 'error':
        return '#f44336';
      default:
        return '#ff9800';
    }
  };

  const formatTableName = (name) => {
    return name
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  };

  if (loading) {
    return <div className="page-loading">Loading database status...</div>;
  }

  return (
    <div className="system-utilities-page">
      <div className="page-header">
        <h1>System Utilities</h1>
        <button
          className="glass-button glass-button-secondary"
          onClick={loadDatabaseStatus}
          disabled={loading}
        >
          🔄 Refresh
        </button>
      </div>

      <div className="utilities-section">
        <h2>Database Utilities</h2>
        
        <div className="database-overview">
          <div className="overview-card">
            <div className="overview-label">Overall Status</div>
            <div 
              className="overview-value"
              style={{ color: getStatusColor(dbStatus?.overall) }}
            >
              {dbStatus?.overall?.toUpperCase() || 'UNKNOWN'}
            </div>
          </div>
          <div className="overview-card">
            <div className="overview-label">Total Tables</div>
            <div className="overview-value">{dbStatus?.tables?.length || 0}</div>
          </div>
          <div className="overview-card">
            <div className="overview-label">Total Records</div>
            <div className="overview-value">
              {dbStatus?.tables?.reduce((sum, table) => sum + (table.count || 0), 0) || 0}
            </div>
          </div>
        </div>

        <div className="database-actions">
          <button
            className="glass-button glass-button-primary"
            onClick={handleOptimize}
            disabled={actionLoading.optimize}
          >
            {actionLoading.optimize ? '⏳ Optimizing...' : '⚡ Optimize Database'}
          </button>
          <button
            className="glass-button glass-button-secondary"
            onClick={handleBackupFull}
            disabled={actionLoading['backup-full']}
          >
            {actionLoading['backup-full'] ? '⏳ Backing up...' : '💾 Backup Full Database'}
          </button>
          <button
            className="glass-button glass-button-secondary"
            onClick={handleRestoreFull}
            disabled={actionLoading['restore-full'] || !backupStatus?.fullDatabase?.hasBackup}
          >
            {actionLoading['restore-full'] ? '⏳ Restoring...' : '📥 Restore Full Database'}
          </button>
        </div>

        <div className={`database-tables ${tablesExpanded ? 'expanded' : 'collapsed'}`}>
          <div 
            className="database-tables-header"
            onClick={() => setTablesExpanded(!tablesExpanded)}
            style={{ cursor: 'pointer' }}
          >
            <h3>Database Tables</h3>
            <div className="tables-summary">
              <span className="summary-item">
                <strong>{dbStatus?.tables?.length || 0}</strong> tables
              </span>
              <span className="summary-item">
                <strong>
                  {dbStatus?.tables?.reduce((sum, table) => sum + (table.count || 0), 0)?.toLocaleString() || 0}
                </strong> total records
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
                setTablesExpanded(!tablesExpanded);
              }}
            >
              {tablesExpanded ? '▼' : '▶'}
            </button>
          </div>
          
          {tablesExpanded && (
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
                              onClick={() => handleRepair(table.name)}
                              disabled={actionLoading[`repair-${table.name}`]}
                              title="Repair and optimize table"
                            >
                              {actionLoading[`repair-${table.name}`] ? '⏳' : '🔧'} Repair
                            </button>
                            <button
                              className="glass-button-small"
                              onClick={() => handleBackupTable(table.name)}
                              disabled={actionLoading[`backup-${table.name}`]}
                              title="Backup table"
                              style={{ background: 'rgba(0, 122, 255, 0.2)', borderColor: 'rgba(0, 122, 255, 0.3)', color: '#007AFF' }}
                            >
                              {actionLoading[`backup-${table.name}`] ? '⏳' : '💾'} Backup
                            </button>
                            <button
                              className="glass-button-small"
                              onClick={() => handleRestoreTable(table.name)}
                              disabled={actionLoading[`restore-${table.name}`] || !backupInfo?.hasBackup}
                              title="Restore table from backup"
                              style={{ background: 'rgba(52, 199, 89, 0.2)', borderColor: 'rgba(52, 199, 89, 0.3)', color: '#34C759' }}
                            >
                              {actionLoading[`restore-${table.name}`] ? '⏳' : '📥'} Restore
                            </button>
                            <button
                              className="glass-button-small glass-button-danger"
                              onClick={() => handleClearClick(table.name)}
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
      </div>

      <div className="utilities-section">
        <h2>Server Utilities</h2>
        
        <div className={`server-services ${servicesExpanded ? 'expanded' : 'collapsed'}`}>
          <div 
            className="server-services-header"
            onClick={() => {
              setServicesExpanded(!servicesExpanded);
              if (!servicesExpanded) {
                loadEndpointHealth();
                loadServerProcesses();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <h3>Server Services</h3>
            <div className="services-summary">
              <span className="summary-item">
                Status: <strong style={{ color: getServiceStatusColor(serviceStatus?.status, serviceStatus?.healthy) }}>
                  {getServiceStatusText(serviceStatus?.status, serviceStatus?.healthy)}
                </strong>
              </span>
              {serviceStatus?.uptime && (
                <span className="summary-item">
                  Uptime: <strong>{serviceStatus.uptime}</strong>
                </span>
              )}
              {endpointHealth?.summary && (
                <span className="summary-item">
                  <strong>{endpointHealth.summary.healthy || 0}</strong>/{endpointHealth.summary.total || 0} endpoints healthy
                </span>
              )}
              {serverProcesses?.summary && (
                <span className="summary-item">
                  <strong>{serverProcesses.summary.running || 0}</strong>/{serverProcesses.summary.total || 0} processes running
                </span>
              )}
            </div>
            <button 
              className="expand-toggle"
              onClick={(e) => {
                e.stopPropagation();
                setServicesExpanded(!servicesExpanded);
                if (!servicesExpanded) {
                  loadEndpointHealth();
                  loadServerProcesses();
                }
              }}
            >
              {servicesExpanded ? '▼' : '▶'}
            </button>
          </div>

          {servicesExpanded && (
            <div className="server-services-content">
              {/* Backend Service Control */}
              <div className="service-section">
                <h4>Backend Service</h4>
                <div className="service-card">
                  <div className="service-header">
                    <div className="service-info">
                      <div className="service-name">
                        <span 
                          className="service-status-dot"
                          style={{ backgroundColor: getServiceStatusColor(serviceStatus?.status, serviceStatus?.healthy) }}
                        ></span>
                        <strong>Backend Service</strong>
                      </div>
                      <div className="service-details">
                        {serviceStatus?.status && (
                          <div className="service-detail">
                            <span className="detail-label">Status:</span>
                            <span 
                              className="detail-value"
                              style={{ color: getServiceStatusColor(serviceStatus.status, serviceStatus.healthy) }}
                            >
                              {getServiceStatusText(serviceStatus.status, serviceStatus.healthy)}
                            </span>
                          </div>
                        )}
                        {serviceStatus?.uptime && (
                          <div className="service-detail">
                            <span className="detail-label">Uptime:</span>
                            <span className="detail-value">{serviceStatus.uptime}</span>
                          </div>
                        )}
                        {serviceStatus?.version && (
                          <div className="service-detail">
                            <span className="detail-label">Version:</span>
                            <span className="detail-value">{serviceStatus.version}</span>
                          </div>
                        )}
                        {serviceStatus?.containerId && (
                          <div className="service-detail">
                            <span className="detail-label">Container ID:</span>
                            <span className="detail-value" style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                              {serviceStatus.containerId.substring(0, 12)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="service-actions">
                      <button
                        className="glass-button-small glass-button-secondary"
                        onClick={() => handleServiceAction('restart')}
                        disabled={actionLoading['service-restart']}
                        title="Restart the backend service"
                      >
                        {actionLoading['service-restart'] ? '⏳' : '🔄'} Restart
                      </button>
                      <button
                        className="glass-button-small"
                        onClick={() => handleServiceAction('stop')}
                        disabled={actionLoading['service-stop'] || serviceStatus?.status === 'stopped'}
                        title="Stop the backend service"
                        style={{ background: 'rgba(255, 149, 0, 0.2)', borderColor: 'rgba(255, 149, 0, 0.3)', color: '#FF9500' }}
                      >
                        {actionLoading['service-stop'] ? '⏳' : '⏹️'} Stop
                      </button>
                      <button
                        className="glass-button-small"
                        onClick={() => handleServiceAction('fix')}
                        disabled={actionLoading['service-fix']}
                        title="Fix backend service (restart + health check)"
                        style={{ background: 'rgba(0, 122, 255, 0.2)', borderColor: 'rgba(0, 122, 255, 0.3)', color: '#007AFF' }}
                      >
                        {actionLoading['service-fix'] ? '⏳' : '🔧'} Fix
                      </button>
                    </div>
                  </div>
                  {serviceStatus?.error && (
                    <div className="service-error">
                      ⚠️ {serviceStatus.error}
                    </div>
                  )}
                </div>
              </div>

              {/* API Endpoints Health */}
              <div className="service-section">
                <h4>API Endpoints ({endpointHealth?.summary?.total || endpointHealth?.data?.length || 0})</h4>
                {endpointHealth?.summary && (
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
                {endpointHealth && endpointHealth.data && endpointHealth.data.length > 0 ? (
                  <div className="endpoints-table-container">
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
                ) : (
                  <div className="empty-state" style={{ padding: '20px', textAlign: 'center', color: 'rgba(255, 255, 255, 0.7)' }}>
                    {endpointHealth === null ? (
                      'Loading endpoint health...'
                    ) : (
                      'No endpoint metrics available yet. Endpoints will appear here as they receive requests.'
                    )}
                  </div>
                )}
              </div>

              {/* Server Processes */}
              {serverProcesses && (
                <div className="service-section">
                  <h4>Server Processes ({serverProcesses.summary?.total || 0})</h4>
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
                        {serverProcesses.processes?.map((process, idx) => (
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
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Restore Confirmation Modal */}
      {showRestoreModal && restoreTarget && (
        <div className="modal-overlay" onClick={() => setShowRestoreModal(false)}>
          <div className="modal-content glass-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>⚠️ Confirm Restore</h2>
              <button className="modal-close" onClick={() => setShowRestoreModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#fff' }}>
                <strong style={{ color: '#f44336' }}>WARNING: This will replace all data!</strong><br />
                You are about to restore <strong>{restoreTarget.name}</strong> from backup:
                <br /><br />
                <code style={{ background: 'rgba(0,0,0,0.3)', padding: '8px', borderRadius: '4px' }}>
                  {restoreTarget.backupFile}
                </code>
                <br /><br />
                This action cannot be undone!
              </p>
              <p style={{ marginBottom: '20px', color: '#ccc' }}>
                To confirm, please type "RESTORE" in the box below:
              </p>
              <input
                type="text"
                value={restoreConfirmText}
                onChange={(e) => setRestoreConfirmText(e.target.value)}
                placeholder="Type RESTORE to confirm"
                className="confirmation-input"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid var(--glass-border)',
                  background: 'var(--input-bg)',
                  color: 'var(--text-primary)',
                  fontSize: '1rem',
                }}
              />
            </div>
            <div className="modal-footer">
              <button 
                className="glass-button glass-button-secondary"
                onClick={() => {
                  setShowRestoreModal(false);
                  setRestoreTarget(null);
                  setRestoreConfirmText('');
                }}
              >
                Cancel
              </button>
              <button
                className="glass-button glass-button-danger"
                onClick={handleRestoreConfirm}
                disabled={restoreConfirmText !== 'RESTORE' || actionLoading[`restore-${restoreTarget.name}`]}
              >
                {actionLoading[`restore-${restoreTarget.name}`] ? '⏳ Restoring...' : '📥 Restore'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Confirmation Modal */}
      {showClearConfirm && clearTarget && (
        <div 
          className="modal-overlay" 
          onClick={() => {
            log.debug('Modal overlay clicked, closing');
            setShowClearConfirm(false);
            setClearTarget(null);
            setClearConfirmText('');
          }}
          style={{ zIndex: 10000 }}
        >
          <div 
            className="modal-content glass-card" 
            onClick={(e) => {
              e.stopPropagation();
              console.log('[SystemUtilities] Modal content clicked, preventing close');
            }}
            style={{ zIndex: 10001 }}
          >
            <div className="modal-header">
              <h2>⚠️ Confirm Clear Database</h2>
              <button 
                className="modal-close"
                onClick={() => {
                  setShowClearConfirm(false);
                  setClearTarget(null);
                  setClearConfirmText('');
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#fff' }}>
                {clearTarget.isCritical ? (
                  <>
                    <strong style={{ color: '#f44336' }}>WARNING: This is a CRITICAL table!</strong><br />
                    You are about to delete <strong>{clearTarget.count.toLocaleString()}</strong> records from the <strong>{clearTarget.name}</strong> table.
                    <br /><br />
                    This action cannot be undone!
                  </>
                ) : (
                  <>
                    You are about to delete <strong>{clearTarget.count.toLocaleString()}</strong> records from the <strong>{clearTarget.name}</strong> table.
                    <br /><br />
                    This action cannot be undone!
                  </>
                )}
              </p>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '10px', color: '#fff', fontWeight: 'bold' }}>
                  Type "DELETE" to confirm:
                </label>
                <input
                  type="text"
                  value={clearConfirmText}
                  onChange={(e) => setClearConfirmText(e.target.value)}
                  placeholder="Type DELETE here"
                  style={{
                    width: '100%',
                    padding: '12px',
                    fontSize: '1rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                  }}
                  autoFocus
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="glass-button glass-button-secondary"
                onClick={() => {
                  setShowClearConfirm(false);
                  setClearTarget(null);
                  setClearConfirmText('');
                }}
              >
                Cancel
              </button>
              <button
                className="glass-button glass-button-danger"
                onClick={handleClearConfirm}
                disabled={clearConfirmText !== 'DELETE' || actionLoading[`clear-${clearTarget.name}`]}
              >
                {actionLoading[`clear-${clearTarget.name}`] ? '⏳ Clearing...' : '🗑️ Clear Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SystemUtilitiesPage;

