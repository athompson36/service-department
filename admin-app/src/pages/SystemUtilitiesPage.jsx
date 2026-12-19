/**
 * System Utilities Page
 * Database maintenance and system utilities for administration
 * 
 * @component
 * @param {string} apiKey - API key for backend authentication
 * @returns {React.ReactElement} System utilities page component
 * 
 * Features:
 * - Database status monitoring
 * - Table repair and optimization
 * - Backup and restore operations
 * - Service health monitoring
 * - Endpoint health checks
 * - Server process monitoring
 */

import React, { useState, useEffect, useCallback } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import DatabaseOverview from '../components/DatabaseOverview';
import DatabaseTablesList from '../components/DatabaseTablesList';
import BackendServiceControl from '../components/BackendServiceControl';
import EndpointHealthTable from '../components/EndpointHealthTable';
import ServerProcessesTable from '../components/ServerProcessesTable';
import ClearConfirmModal from '../components/ClearConfirmModal';
import RestoreConfirmModal from '../components/RestoreConfirmModal';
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
      let errorMessage = `Failed to clear table ${tableName}`;
      if (error.response?.data) {
        if (error.response.data.error) {
          errorMessage = error.response.data.error.message || error.response.data.error.code || errorMessage;
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }

      handleApiError(error, `Clearing table ${tableName}`);
      log.error(errorMessage, error);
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

  const getServiceStatusColor = (status, healthy) => {
    if (healthy === true || status === 'running' || status === 'healthy') {
      return '#34C759';
    }
    if (status === 'degraded' || status === 'warning') {
      return '#FF9500';
    }
    if (healthy === false || status === 'stopped' || status === 'error' || status === 'down') {
      return '#FF3B30';
    }
    return '#8E8E93';
  };

  const getServiceStatusText = (status, healthy) => {
    if (status) {
      return status.charAt(0).toUpperCase() + status.slice(1);
    }
    if (healthy === true) return 'Healthy';
    if (healthy === false) return 'Unhealthy';
    return 'Unknown';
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
        
        <DatabaseOverview dbStatus={dbStatus} getStatusColor={getStatusColor} />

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

        <DatabaseTablesList
          dbStatus={dbStatus}
          backupStatus={backupStatus}
          expanded={tablesExpanded}
          onToggleExpanded={() => setTablesExpanded(!tablesExpanded)}
          actionLoading={actionLoading}
          onRepair={handleRepair}
          onBackup={handleBackupTable}
          onRestore={handleRestoreTable}
          onClear={handleClearClick}
          getStatusColor={getStatusColor}
          getTableBackupStatus={getTableBackupStatus}
          formatTableName={formatTableName}
        />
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
                <BackendServiceControl apiKey={apiKey} />
              </div>

              {/* API Endpoints Health */}
              <div className="service-section">
                <h4>API Endpoints ({endpointHealth?.summary?.total || endpointHealth?.data?.length || 0})</h4>
                <EndpointHealthTable
                  endpointHealth={endpointHealth}
                  getEndpointStatusColor={getEndpointStatusColor}
                  getMethodColor={getMethodColor}
                />
              </div>

              {/* Server Processes */}
              {serverProcesses && (
                <div className="service-section">
                  <h4>Server Processes ({serverProcesses.summary?.total || 0})</h4>
                  <ServerProcessesTable serverProcesses={serverProcesses} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <RestoreConfirmModal
        isOpen={showRestoreModal}
        restoreTarget={restoreTarget}
        restoreConfirmText={restoreConfirmText}
        onConfirmTextChange={setRestoreConfirmText}
        onConfirm={handleRestoreConfirm}
        onCancel={() => {
          setShowRestoreModal(false);
          setRestoreTarget(null);
          setRestoreConfirmText('');
        }}
        loading={actionLoading[`restore-${restoreTarget?.name}`]}
      />

      <ClearConfirmModal
        isOpen={showClearConfirm}
        clearTarget={clearTarget}
        clearConfirmText={clearConfirmText}
        onConfirmTextChange={setClearConfirmText}
        onConfirm={handleClearConfirm}
        onCancel={() => {
          setShowClearConfirm(false);
          setClearTarget(null);
          setClearConfirmText('');
        }}
        loading={actionLoading[`clear-${clearTarget?.name}`]}
      />
    </div>
  );
}

export default SystemUtilitiesPage;

