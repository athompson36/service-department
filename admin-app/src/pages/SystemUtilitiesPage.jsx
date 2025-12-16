/**
 * System Utilities Page
 * Database maintenance and system utilities
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import './SystemUtilitiesPage.css';

function SystemUtilitiesPage({ apiKey }) {
  const [dbStatus, setDbStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearTarget, setClearTarget] = useState(null);
  const [clearConfirmText, setClearConfirmText] = useState('');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadDatabaseStatus();
  }, [apiKey]);

  const loadDatabaseStatus = async () => {
    try {
      setLoading(true);
      console.log('[SystemUtilities] Loading database status...');
      const status = await apiService.getDatabaseStatus();
      console.log('[SystemUtilities] Database status received:', status);
      setDbStatus(status);
    } catch (error) {
      console.error('[SystemUtilities] Error loading database status:', error);
      console.error('[SystemUtilities] Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });
      
      const errorMessage = error.response?.data?.error?.message 
        || error.response?.data?.message 
        || error.message 
        || 'Failed to load database status';
      
      notificationService.showNotification(
        `Failed to load database status: ${errorMessage}`,
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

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
      console.error('Error repairing table:', error);
      notificationService.showNotification(
        `Failed to repair table: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading({ ...actionLoading, [`repair-${tableName}`]: false });
    }
  };

  const handleClearClick = (tableName) => {
    console.log('[SystemUtilities] Clear button clicked for table:', tableName);
    const count = dbStatus?.tables?.find(t => t.name === tableName)?.count || 0;
    console.log('[SystemUtilities] Table count:', count);
    
    if (count === 0) {
      notificationService.showNotification(
        `Table ${tableName} is already empty`,
        'info'
      );
      return;
    }

    const isCritical = ['user', 'apiKey'].includes(tableName);
    const target = { name: tableName, count, isCritical };
    console.log('[SystemUtilities] Setting clear target:', target);
    setClearTarget(target);
    setClearConfirmText('');
    setShowClearConfirm(true);
    console.log('[SystemUtilities] Modal should now be visible, showClearConfirm:', true);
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
      console.log('[SystemUtilities] Clearing table:', tableName, 'isCritical:', isCritical);
      console.log('[SystemUtilities] Calling apiService.clearDatabaseTable...');
      
      const result = await apiService.clearDatabaseTable(tableName, isCritical);
      console.log('[SystemUtilities] Clear result:', result);
      console.log('[SystemUtilities] Clear result.data:', result.data);
      console.log('[SystemUtilities] Clear result.success:', result.success);
      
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
      console.error('[SystemUtilities] Error clearing table:', error);
      console.error('[SystemUtilities] Error stack:', error.stack);
      console.error('[SystemUtilities] Error details:', {
        message: error.message,
        response: error.response,
        responseData: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText,
      });
      
      let errorMessage = 'Failed to clear table';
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
      console.error('Error optimizing database:', error);
      notificationService.showNotification(
        `Failed to optimize database: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    } finally {
      setActionLoading({ ...actionLoading, optimize: false });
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
        </div>

        <div className="database-tables">
          <h3>Database Tables</h3>
          <div className="tables-grid">
            {dbStatus?.tables?.map((table) => (
              <div key={table.name} className="table-card">
                <div className="table-header">
                  <div className="table-name">{formatTableName(table.name)}</div>
                  <div 
                    className="table-status"
                    style={{ color: getStatusColor(table.status) }}
                  >
                    {table.status === 'ok' ? '✓' : '✗'}
                  </div>
                </div>
                <div className="table-info">
                  <div className="table-count">
                    <span className="count-label">Records:</span>
                    <span className="count-value">{table.count?.toLocaleString() || 0}</span>
                  </div>
                  {table.error && (
                    <div className="table-error">{table.error}</div>
                  )}
                </div>
                <div className="table-actions">
                  <button
                    className="glass-button glass-button-small glass-button-secondary"
                    onClick={() => handleRepair(table.name)}
                    disabled={actionLoading[`repair-${table.name}`]}
                  >
                    {actionLoading[`repair-${table.name}`] ? '⏳' : '🔧'} Repair
                  </button>
                  <button
                    className="glass-button glass-button-small glass-button-danger"
                    onClick={() => handleClearClick(table.name)}
                    disabled={actionLoading[`clear-${table.name}`] || table.count === 0}
                  >
                    {actionLoading[`clear-${table.name}`] ? '⏳' : '🗑️'} Clear
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Clear Confirmation Modal */}
      {showClearConfirm && clearTarget && (
        <div 
          className="modal-overlay" 
          onClick={() => {
            console.log('[SystemUtilities] Modal overlay clicked, closing');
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

