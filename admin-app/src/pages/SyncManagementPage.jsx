/**
 * Sync Management Page
 * Manage Plaid and QuickBooks integrations and sync status
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './SyncManagementPage.css';

const log = logger.withContext('SyncManagementPage');

function SyncManagementPage({ apiKey }) {
  const [loading, setLoading] = useState(false);
  const [quickbooksStatus, setQuickbooksStatus] = useState(null);
  const [plaidStatus, setPlaidStatus] = useState(null);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [reconciliationReport, setReconciliationReport] = useState(null);
  const [pendingItems, setPendingItems] = useState(null);

  // QuickBooks Configuration
  const [qbConfig, setQbConfig] = useState({
    consumerKey: '',
    consumerSecret: '',
    oauthToken: '',
    oauthTokenSecret: '',
    realmId: '',
    useSandbox: true,
  });

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
      loadStatus();
      loadBankAccounts();
      loadReconciliation();
    }
  }, [apiKey]);

  const loadStatus = async () => {
    try {
      const qbStatus = await apiService.getQuickBooksStatus();
      setQuickbooksStatus(qbStatus);
    } catch (error) {
      log.error('Error loading QuickBooks status', error);
      handleApiError(error, 'Loading QuickBooks status');
    }
  };

  const loadBankAccounts = async () => {
    try {
      const accounts = await apiService.getBankAccounts();
      setBankAccounts(Array.isArray(accounts) ? accounts : []);
    } catch (error) {
      log.error('Error loading bank accounts', error);
      handleApiError(error, 'Loading bank accounts');
    }
  };

  const loadReconciliation = async () => {
    try {
      const report = await apiService.getReconciliationReport();
      setReconciliationReport(report);
      const pending = await apiService.getPendingReconciliation();
      setPendingItems(pending);
    } catch (error) {
      log.error('Error loading reconciliation', error);
      handleApiError(error, 'Loading reconciliation');
    }
  };

  const configureQuickBooks = async () => {
    try {
      setLoading(true);
      await apiService.configureQuickBooks(qbConfig);
      notificationService.showNotification('QuickBooks configured successfully!', 'success');
      await loadStatus();
    } catch (error) {
      log.error('Error configuring QuickBooks', error);
      handleApiError(error, 'Configuring QuickBooks');
    } finally {
      setLoading(false);
    }
  };

  const syncBankAccount = async (accountId) => {
    try {
      setLoading(true);
      const result = await apiService.syncBankAccount(accountId);
      notificationService.showNotification(
        `Synced: ${result?.imported ?? 0} imported, ${result?.updated ?? 0} updated`,
        'success'
      );
      await loadBankAccounts();
    } catch (error) {
      log.error('Error syncing bank account', error);
      handleApiError(error, 'Syncing bank account');
    } finally {
      setLoading(false);
    }
  };

  const exportToQuickBooks = async (type, id) => {
    try {
      setLoading(true);
      if (type === 'invoice') {
        await apiService.exportInvoiceToQuickBooks(id);
      } else if (type === 'supplier-invoice') {
        await apiService.exportSupplierInvoiceToQuickBooks(id);
      }
      notificationService.showNotification('Exported to QuickBooks successfully!', 'success');
      await loadReconciliation();
    } catch (error) {
      log.error('Error exporting to QuickBooks', error);
      handleApiError(error, 'Exporting to QuickBooks');
    } finally {
      setLoading(false);
    }
  };

  const batchExport = async () => {
    if (!pendingItems) return;
    
    const invoiceIds = pendingItems.invoices?.map(i => i.id) || [];
    const supplierInvoiceIds = pendingItems.supplierInvoices?.map(i => i.id) || [];

    if (invoiceIds.length === 0 && supplierInvoiceIds.length === 0) {
      notificationService.showNotification('No items to export', 'info');
      return;
    }

    try {
      setLoading(true);
      const result = await apiService.batchExportToQuickBooks(invoiceIds, supplierInvoiceIds);
      notificationService.showNotification(
        `Batch export completed: ${result?.invoices?.success?.length ?? 0} invoices, ${result?.supplierInvoices?.success?.length ?? 0} supplier invoices`,
        'success'
      );
      await loadReconciliation();
    } catch (error) {
      log.error('Error batch exporting', error);
      handleApiError(error, 'Batch exporting to QuickBooks');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sync-management-page">
      <div className="page-header">
        <h1 className="text-heading-large">🔄 Sync Management</h1>
        <p className="text-secondary">Manage Plaid and QuickBooks integrations</p>
      </div>

      <div className="sync-content">
        {/* QuickBooks Configuration */}
        <div className="glass-card">
          <h2 className="text-heading">QuickBooks Integration</h2>
          {quickbooksStatus?.configured ? (
            <div className="status-badge configured">✓ Configured</div>
          ) : (
            <div className="status-badge not-configured">⚠ Not Configured</div>
          )}
          
          {!quickbooksStatus?.configured && (
            <div className="config-form">
              <div className="form-group">
                <label>Consumer Key</label>
                <input
                  type="text"
                  className="glass-input"
                  value={qbConfig.consumerKey}
                  onChange={(e) => setQbConfig({ ...qbConfig, consumerKey: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Consumer Secret</label>
                <input
                  type="password"
                  className="glass-input"
                  value={qbConfig.consumerSecret}
                  onChange={(e) => setQbConfig({ ...qbConfig, consumerSecret: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>OAuth Token</label>
                <input
                  type="text"
                  className="glass-input"
                  value={qbConfig.oauthToken}
                  onChange={(e) => setQbConfig({ ...qbConfig, oauthToken: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>OAuth Token Secret</label>
                <input
                  type="password"
                  className="glass-input"
                  value={qbConfig.oauthTokenSecret}
                  onChange={(e) => setQbConfig({ ...qbConfig, oauthTokenSecret: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Realm ID</label>
                <input
                  type="text"
                  className="glass-input"
                  value={qbConfig.realmId}
                  onChange={(e) => setQbConfig({ ...qbConfig, realmId: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={qbConfig.useSandbox}
                    onChange={(e) => setQbConfig({ ...qbConfig, useSandbox: e.target.checked })}
                  />
                  Use Sandbox
                </label>
              </div>
              <button
                className="glass-button glass-button-primary"
                onClick={configureQuickBooks}
                disabled={loading}
              >
                {loading ? 'Configuring...' : 'Configure QuickBooks'}
              </button>
            </div>
          )}
        </div>

        {/* Plaid Bank Accounts */}
        <div className="glass-card">
          <h2 className="text-heading">Plaid Bank Accounts</h2>
          {bankAccounts.length === 0 ? (
            <p className="text-secondary">No bank accounts connected. Use the Plaid Link flow to connect accounts.</p>
          ) : (
            <div className="bank-accounts-list">
              {bankAccounts.map((account) => (
                <div key={account.id} className="bank-account-item">
                  <div className="account-info">
                    <h3>{account.name}</h3>
                    <p>{account.institutionName} • {account.mask || 'N/A'}</p>
                    <p className="text-secondary">
                      Last synced: {account.lastSyncedAt ? new Date(account.lastSyncedAt).toLocaleString() : 'Never'}
                    </p>
                  </div>
                  <button
                    className="glass-button glass-button-secondary"
                    onClick={() => syncBankAccount(account.id)}
                    disabled={loading}
                  >
                    Sync Now
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reconciliation Report */}
        {reconciliationReport && (reconciliationReport.invoices || reconciliationReport.supplierInvoices) && (
          <div className="glass-card">
            <h2 className="text-heading">Reconciliation Status</h2>
            <div className="reconciliation-stats">
              <div className="stat-item">
                <label>Invoices</label>
                <div className="stat-value">
                  {reconciliationReport.invoices?.synced ?? 0} / {reconciliationReport.invoices?.total ?? 0} synced
                </div>
                <div className="stat-details">
                  {reconciliationReport.invoices?.pending ?? 0} pending, {reconciliationReport.invoices?.errors ?? 0} errors
                </div>
              </div>
              <div className="stat-item">
                <label>Supplier Invoices</label>
                <div className="stat-value">
                  {reconciliationReport.supplierInvoices?.synced ?? 0} / {reconciliationReport.supplierInvoices?.total ?? 0} synced
                </div>
                <div className="stat-details">
                  {reconciliationReport.supplierInvoices?.pending ?? 0} pending, {reconciliationReport.supplierInvoices?.errors ?? 0} errors
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pending Items */}
        {pendingItems && (pendingItems.invoices?.length > 0 || pendingItems.supplierInvoices?.length > 0) && (
          <div className="glass-card">
            <h2 className="text-heading">Pending Sync Items</h2>
            <div className="pending-items">
              {pendingItems.invoices && pendingItems.invoices.length > 0 && (
                <div className="pending-section">
                  <h3>Invoices ({pendingItems.invoices.length})</h3>
                  <div className="items-list">
                    {pendingItems.invoices.slice(0, 10).map((invoice) => (
                      <div key={invoice.id} className="item-row">
                        <span>{invoice.invoiceNumber} - ${parseFloat(invoice.total || 0).toFixed(2)}</span>
                        <button
                          className="glass-button glass-button-small"
                          onClick={() => exportToQuickBooks('invoice', invoice.id)}
                          disabled={loading}
                        >
                          Export
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {pendingItems.supplierInvoices && pendingItems.supplierInvoices.length > 0 && (
                <div className="pending-section">
                  <h3>Supplier Invoices ({pendingItems.supplierInvoices.length})</h3>
                  <div className="items-list">
                    {pendingItems.supplierInvoices.slice(0, 10).map((invoice) => (
                      <div key={invoice.id} className="item-row">
                        <span>{invoice.invoiceNumber} - ${parseFloat(invoice.amount || 0).toFixed(2)}</span>
                        <button
                          className="glass-button glass-button-small"
                          onClick={() => exportToQuickBooks('supplier-invoice', invoice.id)}
                          disabled={loading}
                        >
                          Export
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button
                className="glass-button glass-button-primary"
                onClick={batchExport}
                disabled={loading}
              >
                {loading ? 'Exporting...' : 'Batch Export All'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SyncManagementPage;









