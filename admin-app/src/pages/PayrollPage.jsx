/**
 * Payroll Page
 * Manage payroll runs, view entries, and process payments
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
import './PayrollPage.css';

const log = logger.withContext('PayrollPage');

function PayrollPage({ apiKey }) {
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [selectedRun, setSelectedRun] = useState(null);
  const [runEntries, setRunEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const [formData, setFormData] = useState({
    periodStart: '',
    periodEnd: '',
    payDate: '',
  });

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadPayrollRuns();
  }, [apiKey]);

  const loadPayrollRuns = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getPayrollRuns();
      const runs = Array.isArray(data) ? data : (data?.runs || data?.data || []);
      setPayrollRuns(Array.isArray(runs) ? runs : []);
    } catch (err) {
      log.error('Error loading payroll runs', err);
      setError(err);
      handleApiError(err, 'Loading payroll runs');
    } finally {
      setLoading(false);
    }
  };

  const loadPayrollRunDetails = async (runId) => {
    try {
      const run = await apiService.getPayrollRun(runId);
      setSelectedRun(run);
      setRunEntries(run.entries || []);
      setShowDetailsModal(true);
    } catch (err) {
      log.error('Error loading payroll run details', err);
      handleApiError(err, 'Loading payroll run details');
    }
  };

  const handleCreate = () => {
    const today = new Date();
    const twoWeeksAgo = new Date(today);
    twoWeeksAgo.setDate(today.getDate() - 14);
    const nextFriday = new Date(today);
    const daysUntilFriday = ((5 - today.getDay() + 7) % 7) || 7;
    nextFriday.setDate(today.getDate() + daysUntilFriday);

    setFormData({
      periodStart: twoWeeksAgo.toISOString().split('T')[0],
      periodEnd: today.toISOString().split('T')[0],
      payDate: nextFriday.toISOString().split('T')[0],
    });
    setShowCreateModal(true);
  };

  const handlePreview = async () => {
    if (!formData.periodStart || !formData.periodEnd || !formData.payDate) {
      notificationService.showNotification('Please fill in all date fields', 'warning');
      return;
    }

    try {
      setCalculating(true);
      const data = await apiService.calculatePayroll({
        periodStart: new Date(formData.periodStart).toISOString(),
        periodEnd: new Date(formData.periodEnd).toISOString(),
        payDate: new Date(formData.payDate).toISOString(),
      });
      setPreviewData(data);
    } catch (err) {
      log.error('Error previewing payroll', err);
      handleApiError(err, 'Previewing payroll calculation');
    } finally {
      setCalculating(false);
    }
  };

  const handleSave = async () => {
    if (!formData.periodStart || !formData.periodEnd || !formData.payDate) {
      notificationService.showNotification('Please fill in all date fields', 'warning');
      return;
    }

    setSaving(true);
    try {
      await apiService.createPayrollRun({
        periodStart: new Date(formData.periodStart).toISOString(),
        periodEnd: new Date(formData.periodEnd).toISOString(),
        payDate: new Date(formData.payDate).toISOString(),
      });
      notificationService.showNotification('Payroll run created successfully', 'success');
      setShowCreateModal(false);
      setFormData({ periodStart: '', periodEnd: '', payDate: '' });
      setPreviewData(null);
      loadPayrollRuns();
    } catch (err) {
      log.error('Error creating payroll run', err);
      handleApiError(err, 'Creating payroll run');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (run) => {
    if (!window.confirm(`Approve payroll run ${run.runNumber}? This will lock the payroll for processing.`)) {
      return;
    }

    try {
      await apiService.approvePayrollRun(run.id);
      notificationService.showNotification('Payroll run approved successfully', 'success');
      loadPayrollRuns();
    } catch (err) {
      log.error('Error approving payroll run', err);
      handleApiError(err, 'Approving payroll run');
    }
  };

  const handleProcess = async (run) => {
    if (!window.confirm(`Process payments for payroll run ${run.runNumber}? This will initiate payment processing.`)) {
      return;
    }

    try {
      await apiService.processPayrollRun(run.id);
      notificationService.showNotification('Payroll processing initiated', 'success');
      loadPayrollRuns();
    } catch (err) {
      log.error('Error processing payroll', err);
      handleApiError(err, 'Processing payroll');
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      draft: { class: 'badge-draft', label: 'Draft' },
      calculated: { class: 'badge-calculated', label: 'Calculated' },
      approved: { class: 'badge-approved', label: 'Approved' },
      processing: { class: 'badge-processing', label: 'Processing' },
      paid: { class: 'badge-paid', label: 'Paid' },
      failed: { class: 'badge-failed', label: 'Failed' },
    };
    const badge = badges[status] || badges.draft;
    return <span className={`status-badge ${badge.class}`}>{badge.label}</span>;
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={loadPayrollRuns} />;

  return (
    <div className="payroll-page">
      <div className="page-header">
        <h1 className="text-heading-large">💰 Payroll Management</h1>
        <p className="text-secondary">Manage payroll runs, view entries, and process payments</p>
      </div>

      <div className="payroll-actions">
        <button
          className="glass-button glass-button-primary"
          data-testid="create-payroll-run-button"
          data-action="create"
          onClick={handleCreate}
        >
          ➕ Create Payroll Run
        </button>
      </div>

      {payrollRuns.length === 0 ? (
        <EmptyState
          title="No payroll runs found"
          message="Create your first payroll run to get started"
          actionLabel="Create Payroll Run"
          onAction={handleCreate}
        />
      ) : (
        <div className="payroll-runs-list">
          <table className="glass-table">
            <thead>
              <tr>
                <th>Run Number</th>
                <th>Period</th>
                <th>Pay Date</th>
                <th>Employees</th>
                <th>Gross Pay</th>
                <th>Net Pay</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payrollRuns.map((run) => (
                <tr key={run.id} data-payroll-run-id={run.id} data-testid={`payroll-run-row-${run.id}`}>
                  <td>{run.runNumber}</td>
                  <td>
                    {new Date(run.periodStart).toLocaleDateString()} - {new Date(run.periodEnd).toLocaleDateString()}
                  </td>
                  <td>{new Date(run.payDate).toLocaleDateString()}</td>
                  <td>{run.employeeCount || 0}</td>
                  <td>${parseFloat(run.totalGrossPay || 0).toFixed(2)}</td>
                  <td>${parseFloat(run.totalNetPay || 0).toFixed(2)}</td>
                  <td>{getStatusBadge(run.status)}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="glass-button glass-button-small"
                        onClick={() => loadPayrollRunDetails(run.id)}
                      >
                        View
                      </button>
                      {run.status === 'calculated' && (
                        <button
                          className="glass-button glass-button-small glass-button-success"
                          onClick={() => handleApprove(run)}
                        >
                          Approve
                        </button>
                      )}
                      {run.status === 'approved' && (
                        <button
                          className="glass-button glass-button-small glass-button-primary"
                          onClick={() => handleProcess(run)}
                        >
                          Process
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Payroll Run Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setPreviewData(null);
          setFormData({ periodStart: '', periodEnd: '', payDate: '' });
        }}
        title="Create Payroll Run"
      >
        <div className="payroll-form">
          <div className="form-group">
            <label htmlFor="payroll-period-start">Period Start</label>
            <input
              id="payroll-period-start"
              name="periodStart"
              type="date"
              className="glass-input"
              value={formData.periodStart}
              onChange={(e) => setFormData({ ...formData, periodStart: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label htmlFor="payroll-period-end">Period End</label>
            <input
              id="payroll-period-end"
              name="periodEnd"
              type="date"
              className="glass-input"
              value={formData.periodEnd}
              onChange={(e) => setFormData({ ...formData, periodEnd: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label htmlFor="payroll-pay-date">Pay Date</label>
            <input
              id="payroll-pay-date"
              name="payDate"
              type="date"
              className="glass-input"
              value={formData.payDate}
              onChange={(e) => setFormData({ ...formData, payDate: e.target.value })}
            />
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="glass-button glass-button-secondary"
              data-testid="preview-payroll-button"
              onClick={handlePreview}
              disabled={calculating}
            >
              {calculating ? 'Calculating...' : 'Preview Calculation'}
            </button>
            <button
              type="button"
              className="glass-button glass-button-primary"
              data-testid="save-payroll-run-button"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Creating...' : 'Create Payroll Run'}
            </button>
          </div>
          {previewData && (
            <div className="preview-data">
              <h3>Preview</h3>
              <p>Employees: {previewData.employeeCount || 0}</p>
              <p>Total Gross: ${parseFloat(previewData.totalGross || 0).toFixed(2)}</p>
              <p>Total Net: ${parseFloat(previewData.totalNet || 0).toFixed(2)}</p>
            </div>
          )}
        </div>
      </Modal>

      {/* Payroll Run Details Modal */}
      <Modal
        isOpen={showDetailsModal}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedRun(null);
          setRunEntries([]);
        }}
        title={`Payroll Run ${selectedRun?.runNumber || ''}`}
      >
        {selectedRun && (
          <div className="payroll-run-details">
            <div className="details-section">
              <h3>Run Information</h3>
              <p><strong>Status:</strong> {getStatusBadge(selectedRun.status)}</p>
              <p><strong>Period:</strong> {new Date(selectedRun.periodStart).toLocaleDateString()} - {new Date(selectedRun.periodEnd).toLocaleDateString()}</p>
              <p><strong>Pay Date:</strong> {new Date(selectedRun.payDate).toLocaleDateString()}</p>
              <p><strong>Employees:</strong> {selectedRun.employeeCount || 0}</p>
            </div>
            <div className="details-section">
              <h3>Totals</h3>
              <p><strong>Gross Pay:</strong> ${parseFloat(selectedRun.totalGrossPay || 0).toFixed(2)}</p>
              <p><strong>Net Pay:</strong> ${parseFloat(selectedRun.totalNetPay || 0).toFixed(2)}</p>
            </div>
            {runEntries.length > 0 && (
              <div className="details-section">
                <h3>Entries</h3>
                <table className="glass-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Hours</th>
                      <th>Gross</th>
                      <th>Net</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.user?.name || 'N/A'}</td>
                        <td>{parseFloat(entry.regularHours || 0).toFixed(2)}</td>
                        <td>${parseFloat(entry.grossPay || 0).toFixed(2)}</td>
                        <td>${parseFloat(entry.netPay || 0).toFixed(2)}</td>
                        <td>{getStatusBadge(entry.paymentStatus)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default PayrollPage;

