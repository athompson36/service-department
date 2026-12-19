/**
 * Employee Bank Accounts Page
 * Manage employee bank accounts for direct deposit
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import Modal from '../components/Modal';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import './EmployeeBankAccountsPage.css';

const log = logger.withContext('EmployeeBankAccountsPage');

function EmployeeBankAccountsPage({ apiKey }) {
  const [bankAccounts, setBankAccounts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    userId: '',
    accountType: 'checking',
    routingNumber: '',
    accountNumber: '',
    accountName: '',
    bankName: '',
    isPrimary: false,
  });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [accountsData, employeesData] = await Promise.all([
        apiService.getEmployeeBankAccounts().catch(() => []),
        apiService.getEmployees().catch(() => []),
      ]);
      setBankAccounts(Array.isArray(accountsData) ? accountsData : []);
      setEmployees(Array.isArray(employeesData) ? employeesData : []);
    } catch (err) {
      log.error('Error loading data', err);
      setError(err);
      handleApiError(err, 'Loading bank accounts');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingAccount(null);
    setFormData({
      userId: '',
      accountType: 'checking',
      routingNumber: '',
      accountNumber: '',
      accountName: '',
      bankName: '',
      isPrimary: false,
    });
    setShowModal(true);
  };

  const handleEdit = async (account) => {
    try {
      const fullAccount = await apiService.getEmployeeBankAccount(account.id);
      setEditingAccount(fullAccount);
      setFormData({
        userId: fullAccount.userId,
        accountType: fullAccount.accountType || 'checking',
        routingNumber: fullAccount.routingNumber || '',
        accountNumber: fullAccount.accountNumber || '',
        accountName: fullAccount.accountName || '',
        bankName: fullAccount.bankName || '',
        isPrimary: fullAccount.isPrimary || false,
      });
      setShowModal(true);
    } catch (err) {
      log.error('Error loading bank account', err);
      handleApiError(err, 'Loading bank account details');
    }
  };

  const handleDelete = async (account) => {
    const employee = employees.find(e => e.id === account.userId);
    if (!window.confirm(`Delete bank account for ${employee?.name || 'employee'}?`)) {
      return;
    }

    try {
      await apiService.deleteEmployeeBankAccount(account.id);
      notificationService.showNotification('Bank account deleted successfully', 'success');
      loadData();
    } catch (err) {
      log.error('Error deleting bank account', err);
      handleApiError(err, 'Deleting bank account');
    }
  };

  const handleSave = async () => {
    if (!formData.userId || !formData.routingNumber || !formData.accountNumber || !formData.accountName) {
      notificationService.showNotification('Please fill in all required fields', 'warning');
      return;
    }

    setSaving(true);
    try {
      if (editingAccount) {
        await apiService.updateEmployeeBankAccount(editingAccount.id, formData);
        notificationService.showNotification('Bank account updated successfully', 'success');
      } else {
        await apiService.createEmployeeBankAccount(formData);
        notificationService.showNotification('Bank account created successfully', 'success');
      }
      setShowModal(false);
      setEditingAccount(null);
      loadData();
    } catch (err) {
      log.error('Error saving bank account', err);
      handleApiError(err, 'Saving bank account');
    } finally {
      setSaving(false);
    }
  };

  const getEmployeeName = (userId) => {
    const employee = employees.find(e => e.id === userId);
    return employee?.name || 'Unknown';
  };

  const maskAccountNumber = (accountNumber) => {
    if (!accountNumber) return 'N/A';
    if (accountNumber.length <= 4) return accountNumber;
    return `****${accountNumber.slice(-4)}`;
  };

  const filteredAccounts = bankAccounts.filter(account => {
    const employeeName = getEmployeeName(account.userId).toLowerCase();
    return !searchTerm || employeeName.includes(searchTerm.toLowerCase());
  });

  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={loadData} />;

  return (
    <div className="employee-bank-accounts-page">
      <div className="page-header">
        <h1 className="text-heading-large">🏦 Employee Bank Accounts</h1>
        <p className="text-secondary">Manage bank accounts for direct deposit</p>
      </div>

      <div className="page-actions">
        <input
          type="search"
          className="glass-input"
          placeholder="Search by employee name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ maxWidth: '300px' }}
        />
        <button
          className="glass-button glass-button-primary"
          data-testid="add-bank-account-button"
          data-action="create"
          onClick={handleAdd}
        >
          ➕ Add Bank Account
        </button>
      </div>

      {filteredAccounts.length === 0 ? (
        <EmptyState
          title="No bank accounts found"
          message="Add bank accounts to enable direct deposit for employees"
          actionLabel="Add Bank Account"
          onAction={handleAdd}
        />
      ) : (
        <div className="bank-accounts-list">
          <table className="glass-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Account Type</th>
                <th>Account Number</th>
                <th>Bank Name</th>
                <th>Primary</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.map((account) => (
                <tr key={account.id}>
                  <td>{getEmployeeName(account.userId)}</td>
                  <td>{account.accountType === 'checking' ? 'Checking' : 'Savings'}</td>
                  <td>{maskAccountNumber(account.accountNumber)}</td>
                  <td>{account.bankName || 'N/A'}</td>
                  <td>{account.isPrimary ? '✓' : ''}</td>
                  <td>
                    <span className={`status-badge ${account.isActive ? 'badge-active' : 'badge-inactive'}`}>
                      {account.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="glass-button glass-button-small"
                        onClick={() => handleEdit(account)}
                      >
                        Edit
                      </button>
                      <button
                        className="glass-button glass-button-small glass-button-danger"
                        onClick={() => handleDelete(account)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Bank Account Form Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingAccount(null);
        }}
        title={editingAccount ? 'Edit Bank Account' : 'Add Bank Account'}
      >
        <div className="bank-account-form">
          <div className="form-group">
            <label htmlFor="bank-userId">Employee *</label>
            <select
              id="bank-userId"
              name="userId"
              className="glass-input"
              value={formData.userId}
              onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
              disabled={!!editingAccount}
            >
              <option value="">Select employee...</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name} ({employee.email})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="bank-accountType">Account Type *</label>
            <select
              id="bank-accountType"
              name="accountType"
              className="glass-input"
              value={formData.accountType}
              onChange={(e) => setFormData({ ...formData, accountType: e.target.value })}
            >
              <option value="checking">Checking</option>
              <option value="savings">Savings</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="bank-routingNumber">Routing Number *</label>
            <input
              id="bank-routingNumber"
              name="routingNumber"
              type="text"
              className="glass-input"
              value={formData.routingNumber}
              onChange={(e) => setFormData({ ...formData, routingNumber: e.target.value })}
              placeholder="123456789"
              maxLength="9"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bank-accountNumber">Account Number *</label>
            <input
              id="bank-accountNumber"
              name="accountNumber"
              type="text"
              className="glass-input"
              value={formData.accountNumber}
              onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
              placeholder="Account number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bank-accountName">Account Holder Name *</label>
            <input
              id="bank-accountName"
              name="accountName"
              type="text"
              className="glass-input"
              value={formData.accountName}
              onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
              placeholder="John Doe"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bank-bankName">Bank Name</label>
            <input
              id="bank-bankName"
              name="bankName"
              type="text"
              className="glass-input"
              value={formData.bankName}
              onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
              placeholder="Bank name (optional)"
            />
          </div>
          <div className="form-group">
            <label>
              <input
                name="isPrimary"
                type="checkbox"
                checked={formData.isPrimary}
                onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
              />
              Set as primary account
            </label>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="glass-button glass-button-secondary"
              onClick={() => {
                setShowModal(false);
                setEditingAccount(null);
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="glass-button glass-button-primary"
              data-testid="save-bank-account-button"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving...' : editingAccount ? 'Update' : 'Create'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default EmployeeBankAccountsPage;

