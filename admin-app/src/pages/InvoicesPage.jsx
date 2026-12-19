/**
 * Invoices Page
 * View, manage, approve, and send invoices
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import { validateNumber, validateForm } from '../utils/validation';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import BulkActionsBar from '../components/BulkActionsBar';
import './InvoicesPage.css';

const log = logger.withContext('InvoicesPage');

function InvoicesPage({ apiKey }) {
  const [invoices, setInvoices] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [generatingJob, setGeneratingJob] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [selectedInvoices, setSelectedInvoices] = useState(new Set());
  const [bulkOperationLoading, setBulkOperationLoading] = useState(false);
  const [voidingInvoice, setVoidingInvoice] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [invoicesData, jobsData] = await Promise.all([
        apiService.getInvoices().catch(() => []),
        apiService.getJobs().catch(() => []),
      ]);
      // Handle paginated response
      const invoices = invoicesData?.data || invoicesData || [];
      setInvoices(Array.isArray(invoices) ? invoices : []);
      setJobs(jobsData?.data || jobsData || []);
      setSelectedInvoices(new Set()); // Clear selections on reload
    } catch (err) {
      log.error('Error loading data', err);
      setError(err);
      handleApiError(err, 'Loading invoices');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = (job) => {
    setGeneratingJob(job);
    setShowGenerateModal(true);
  };

  const handleEdit = async (invoice) => {
    try {
      const fullInvoice = await apiService.getInvoice(invoice.id);
      setEditingInvoice(fullInvoice);
      setShowModal(true);
    } catch (error) {
      log.error('Error loading invoice', error);
      handleApiError(error, 'Loading invoice details');
    }
  };

  const handleView = async (invoice) => {
    try {
      const fullInvoice = await apiService.getInvoice(invoice.id);
      setViewingInvoice(fullInvoice);
      setShowDetailModal(true);
    } catch (error) {
      log.error('Error loading invoice', error);
      handleApiError(error, 'Loading invoice details');
    }
  };

  const handleApprove = async (invoice) => {
    if (!window.confirm(`Approve and send invoice ${invoice.invoiceNumber}?`)) {
      return;
    }

    try {
      await apiService.approveInvoice(invoice.id);
      notificationService.showNotification('Invoice approved and sent successfully', 'success');
      loadData();
    } catch (error) {
      log.error('Error approving invoice', error);
      handleApiError(error, 'Approving invoice');
    }
  };

  const handleMarkPaid = async (invoice) => {
    if (!window.confirm(`Mark invoice ${invoice.invoiceNumber} as paid?`)) {
      return;
    }

    try {
      await apiService.markInvoicePaid(invoice.id);
      notificationService.showNotification('Invoice marked as paid', 'success');
      loadData();
    } catch (error) {
      log.error('Error marking invoice as paid', error);
      handleApiError(error, 'Marking invoice as paid');
    }
  };

  const handleVoid = (invoice) => {
    setVoidingInvoice(invoice);
    setVoidReason('');
  };

  const handleConfirmVoid = async (e) => {
    e.preventDefault();
    if (!voidingInvoice || !voidReason.trim()) {
      notificationService.showNotification('Please provide a reason to void the invoice', 'warning');
      return;
    }

    setSaving(true);
    try {
      await apiService.voidInvoice(voidingInvoice.id, voidReason.trim());
      notificationService.showNotification('Invoice voided', 'info');
      setVoidingInvoice(null);
      setVoidReason('');
      loadData();
    } catch (error) {
      log.error('Error voiding invoice', error);
      handleApiError(error, 'Voiding invoice');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (invoice) => {
    if (!window.confirm(`Delete invoice ${invoice.invoiceNumber}? This action cannot be undone.`)) {
      return;
    }

    try {
      await apiService.deleteInvoice(invoice.id);
      notificationService.showNotification('Invoice deleted successfully', 'success');
      loadData();
    } catch (error) {
      log.error('Error deleting invoice', error);
      handleApiError(error, 'Deleting invoice');
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingInvoice) {
        await apiService.updateInvoice(editingInvoice.id, formData);
        notificationService.showNotification('Invoice updated successfully', 'success');
      }
      setShowModal(false);
      setEditingInvoice(null);
      loadData();
    } catch (error) {
      log.error('Error saving invoice', error);
      handleApiError(error, 'Saving invoice');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInvoice = async (formData) => {
    setSaving(true);
    try {
      await apiService.generateInvoiceFromJob(generatingJob.id, formData);
      notificationService.showNotification('Invoice generated successfully', 'success');
      setShowGenerateModal(false);
      setGeneratingJob(null);
      loadData();
    } catch (error) {
      log.error('Error generating invoice', error);
      handleApiError(error, 'Generating invoice');
    } finally {
      setSaving(false);
    }
  };

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = !searchTerm ||
      invoice.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.job?.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = !filters.status || invoice.status?.toLowerCase() === filters.status.toLowerCase();
    
    return matchesSearch && matchesStatus;
  });

  const handleExport = async (format) => {
    try {
      // Use backend export endpoint if available
      const blob = await apiService.exportInvoices(format, { search: searchTerm, ...filters });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoices-${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      notificationService.showNotification(`Invoices exported to ${format.toUpperCase()}`, 'success');
    } catch (err) {
      log.error('Error exporting invoices', err);
      // Fallback to client-side export
      if (filteredInvoices.length === 0) {
        notificationService.showNotification('No invoices to export', 'warning');
        return;
      }

      const exportData = filteredInvoices.map(invoice => ({
        'Invoice Number': invoice.invoiceNumber || '',
        'Job': invoice.job?.jobNumber || 'N/A',
        'Customer': invoice.job?.customer?.name || 'N/A',
        'Status': invoice.status || '',
        'Subtotal': invoice.subtotal ? `$${parseFloat(invoice.subtotal).toFixed(2)}` : 'N/A',
        'Tax': invoice.tax ? `$${parseFloat(invoice.tax).toFixed(2)}` : 'N/A',
        'Total': invoice.total ? `$${parseFloat(invoice.total).toFixed(2)}` : 'N/A',
        'Due Date': invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A',
        'Issued': invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : 'N/A',
        'Paid': invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : 'N/A',
      }));

      if (format === 'csv') {
        exportService.exportToCsv(exportData, `invoices-${Date.now()}.csv`);
      } else if (format === 'json') {
        exportService.exportToJson(exportData, `invoices-${Date.now()}.json`);
      }
    }
  };

  // Bulk operations
  const handleSelectInvoice = (invoiceId) => {
    const newSelected = new Set(selectedInvoices);
    if (newSelected.has(invoiceId)) {
      newSelected.delete(invoiceId);
    } else {
      newSelected.add(invoiceId);
    }
    setSelectedInvoices(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedInvoices.size === 0) return;
    
    if (!window.confirm(`Are you sure you want to delete ${selectedInvoices.size} invoice(s)?`)) {
      return;
    }

    try {
      setBulkOperationLoading(true);
      const ids = Array.from(selectedInvoices);
      await apiService.bulkDeleteInvoices(ids);
      notificationService.showNotification(`${ids.length} invoice(s) deleted successfully`, 'success');
      setSelectedInvoices(new Set());
      loadData();
    } catch (err) {
      log.error('Error bulk deleting invoices', err);
      handleApiError(err, 'Bulk deleting invoices');
    } finally {
      setBulkOperationLoading(false);
    }
  };

  const handleBulkExport = () => {
    if (selectedInvoices.size === 0) {
      notificationService.showNotification('Please select invoices to export', 'warning');
      return;
    }

    const selectedData = filteredInvoices.filter(i => selectedInvoices.has(i.id));
    const exportData = selectedData.map(invoice => ({
      'Invoice Number': invoice.invoiceNumber || '',
      'Job': invoice.job?.jobNumber || 'N/A',
      'Customer': invoice.job?.customer?.name || 'N/A',
      'Status': invoice.status || '',
    }));

    exportService.exportToCsv(exportData, `invoices-selected-${Date.now()}.csv`);
    notificationService.showNotification(`${selectedData.length} invoice(s) exported`, 'success');
  };

  const searchFilters = [
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'draft', label: 'Draft' },
        { value: 'sent', label: 'Sent' },
        { value: 'paid', label: 'Paid' },
        { value: 'void', label: 'Void' },
      ],
    },
  ];

  // Get jobs that can generate invoices (supports both Prisma schema statuses 'complete'/'working' and legacy labels)
  const jobsForInvoice = jobs.filter(job =>
    ['complete', 'completed', 'working', 'in-progress'].includes((job.status || '').toLowerCase())
  );

  if (loading) {
    return <LoadingState message="Loading invoices..." />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={loadData} />;
  }

  return (
    <div className="invoices-page">
      <div className="page-header">
        <h1>Invoices</h1>
        <div className="header-actions">
          <button 
            onClick={() => setShowGenerateModal(true)} 
            className="glass-button glass-button-primary"
            disabled={jobsForInvoice.length === 0}
            title={jobsForInvoice.length === 0 ? 'No jobs available for invoice generation' : ''}
          >
            + Generate Invoice
          </button>
          <div className="export-buttons">
            <button onClick={() => handleExport('csv')} className="glass-button glass-button-secondary">
              📥 Export CSV
            </button>
            <button onClick={() => handleExport('json')} className="glass-button glass-button-secondary">
              📥 Export JSON
            </button>
            <button onClick={() => handleExport('excel')} className="glass-button glass-button-secondary">
              📥 Export Excel
            </button>
          </div>
        </div>
      </div>

      <AdvancedSearch
        filters={searchFilters}
        onSearch={(term, newFilters) => {
          setSearchTerm(term || '');
          setFilters(newFilters || {});
        }}
        initialFilters={filters}
        searchTestId="invoice-search-input"
        placeholder="Search invoices by number, job, or customer..."
      />

      {selectedInvoices.size > 0 && (
        <BulkActionsBar
          selectedCount={selectedInvoices.size}
          totalCount={filteredInvoices.length}
          onSelectAll={() => {
            if (selectedInvoices.size === filteredInvoices.length) {
              setSelectedInvoices(new Set());
            } else {
              setSelectedInvoices(new Set(filteredInvoices.map(i => i.id)));
            }
          }}
          onDeselectAll={() => setSelectedInvoices(new Set())}
          onBulkDelete={handleBulkDelete}
          onBulkExport={handleBulkExport}
          isAllSelected={selectedInvoices.size === filteredInvoices.length}
          isIndeterminate={selectedInvoices.size > 0 && selectedInvoices.size < filteredInvoices.length}
        />
      )}

      {filteredInvoices.length === 0 ? (
        <EmptyState
          icon="🧾"
          title="No invoices found"
          message={searchTerm || Object.keys(filters).length > 0 
            ? "Try adjusting your search or filters" 
            : "Get started by generating your first invoice"}
          actionLabel="+ Generate Invoice"
          onAction={() => setShowGenerateModal(true)}
        />
      ) : (
        <div className="invoices-table-container glass-card">
        <table className="invoices-table">
          <thead>
            <tr>
              <th style={{ width: '40px' }}>
                <input
                  type="checkbox"
                  checked={selectedInvoices.size === filteredInvoices.length && filteredInvoices.length > 0}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedInvoices(new Set(filteredInvoices.map(i => i.id)));
                    } else {
                      setSelectedInvoices(new Set());
                    }
                  }}
                />
              </th>
              <th>Invoice #</th>
              <th>Job</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Total</th>
              <th>Due Date</th>
              <th>Issued</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredInvoices.map((invoice) => (
              <tr key={invoice.id}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedInvoices.has(invoice.id)}
                    onChange={() => handleSelectInvoice(invoice.id)}
                  />
                </td>
                <td>{invoice.invoiceNumber}</td>
                  <td>{invoice.job?.jobNumber || 'N/A'}</td>
                  <td>{invoice.job?.customer?.name || 'N/A'}</td>
                  <td>
                    <span className={`status-badge status-${invoice.status?.toLowerCase()}`}>
                      {invoice.status}
                    </span>
                  </td>
                  <td>{invoice.total ? `$${parseFloat(invoice.total).toFixed(2)}` : 'N/A'}</td>
                  <td>{invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'}</td>
                  <td>{invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : 'N/A'}</td>
                  <td>
                    <div className="table-actions">
                      <button onClick={() => handleView(invoice)} className="icon-button" title="View">
                        👁️
                      </button>
                      {invoice.status === 'draft' && (
                        <>
                          <button onClick={() => handleEdit(invoice)} className="icon-button" title="Edit">
                            ✏️
                          </button>
                          <button onClick={() => handleApprove(invoice)} className="icon-button" title="Approve & Send">
                            ✅
                          </button>
                          <button onClick={() => handleDelete(invoice)} className="icon-button" title="Delete">
                            🗑️
                          </button>
                        </>
                      )}
                      {invoice.status === 'sent' && (
                        <>
                          <button onClick={() => handleMarkPaid(invoice)} className="icon-button" title="Mark as Paid">
                            💰
                          </button>
                          <button onClick={() => handleVoid(invoice)} className="icon-button" title="Void">
                            ⚠️
                          </button>
                        </>
                      )}
                      {invoice.status === 'paid' && (
                        <button onClick={() => handleView(invoice)} className="icon-button" title="View Details">
                          📄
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

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingInvoice(null);
        }}
        title={editingInvoice ? 'Edit Invoice' : 'Create Invoice'}
        size="large"
      >
        <InvoiceForm
          invoice={editingInvoice}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingInvoice(null);
          }}
          loading={saving}
        />
      </Modal>

      <Modal
        isOpen={showGenerateModal}
        onClose={() => {
          setShowGenerateModal(false);
          setGeneratingJob(null);
        }}
        title="Generate Invoice from Job"
        size="large"
      >
        <GenerateInvoiceForm
          jobs={jobsForInvoice}
          selectedJob={generatingJob}
          onJobSelect={setGeneratingJob}
          onSave={handleGenerateInvoice}
          onCancel={() => {
            setShowGenerateModal(false);
            setGeneratingJob(null);
          }}
          loading={saving}
        />
      </Modal>

      <Modal
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false);
          setViewingInvoice(null);
        }}
        title={`Invoice ${viewingInvoice?.invoiceNumber || ''}`}
        size="large"
      >
        <InvoiceDetail invoice={viewingInvoice} />
      </Modal>

      <Modal
        isOpen={Boolean(voidingInvoice)}
        onClose={() => {
          setVoidingInvoice(null);
          setVoidReason('');
        }}
        title={`Void Invoice ${voidingInvoice?.invoiceNumber || ''}`}
        size="small"
      >
        <form onSubmit={handleConfirmVoid} data-testid="void-invoice-form">
          <div className="form-group">
            <label htmlFor="void-reason-input">Void Reason *</label>
            <textarea
              id="void-reason-input"
              name="voidReason"
              data-testid="void-reason-input"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Enter reason for voiding this invoice..."
              rows={3}
              required
            />
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="glass-button glass-button-secondary"
              onClick={() => {
                setVoidingInvoice(null);
                setVoidReason('');
              }}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="glass-button glass-button-danger"
              data-testid="confirm-void-button"
              disabled={saving || !voidReason.trim()}
            >
              {saving ? 'Voiding...' : 'Void Invoice'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function InvoiceForm({ invoice, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    subtotal: '',
    tax: '',
    total: '',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (invoice) {
      setFormData({
        subtotal: invoice.subtotal ? parseFloat(invoice.subtotal).toFixed(2) : '',
        tax: invoice.tax ? parseFloat(invoice.tax).toFixed(2) : '',
        total: invoice.total ? parseFloat(invoice.total).toFixed(2) : '',
        notes: invoice.notes || '',
      });
    }
  }, [invoice]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      subtotal: [
        (v) => !v || validateNumber(v, { min: 0, required: false }).valid 
          ? { valid: true } 
          : validateNumber(v, { min: 0, required: false }),
      ],
      tax: [
        (v) => !v || validateNumber(v, { min: 0, required: false }).valid 
          ? { valid: true } 
          : validateNumber(v, { min: 0, required: false }),
      ],
      total: [
        (v) => !v || validateNumber(v, { min: 0, required: false }).valid 
          ? { valid: true } 
          : validateNumber(v, { min: 0, required: false }),
      ],
    };
    
    const result = validateForm(formData, schema);
    setErrors(result.errors);
    return result.valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      const submitData = {
        ...formData,
        subtotal: formData.subtotal ? parseFloat(formData.subtotal) : 0,
        tax: formData.tax ? parseFloat(formData.tax) : 0,
        total: formData.total ? parseFloat(formData.total) : 0,
      };
      onSave(submitData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="invoice-form">
      <div className="form-row">
        <div className="form-group">
          <label>Subtotal</label>
          <input
            type="number"
            step="0.01"
            name="subtotal"
            value={formData.subtotal}
            onChange={handleChange}
            className={errors.subtotal ? 'error' : ''}
          />
          {errors.subtotal && <span className="error-message">{errors.subtotal}</span>}
        </div>
        <div className="form-group">
          <label>Tax</label>
          <input
            type="number"
            step="0.01"
            name="tax"
            value={formData.tax}
            onChange={handleChange}
            className={errors.tax ? 'error' : ''}
          />
          {errors.tax && <span className="error-message">{errors.tax}</span>}
        </div>
        <div className="form-group">
          <label>Total</label>
          <input
            type="number"
            step="0.01"
            name="total"
            value={formData.total}
            onChange={handleChange}
            className={errors.total ? 'error' : ''}
          />
          {errors.total && <span className="error-message">{errors.total}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Notes</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={4}
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Saving...' : 'Update Invoice'}
        </button>
      </div>
    </form>
  );
}

function GenerateInvoiceForm({ jobs, selectedJob, onJobSelect, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    jobId: '',
    dueDateDays: 30,
    notes: '',
    useQuote: false,
    quoteId: '',
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (name === 'jobId') {
      const job = jobs.find(j => j.id === value);
      onJobSelect(job || null);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.jobId) {
      notificationService.showNotification('Please select a job', 'warning');
      return;
    }
    const submitData = {
      dueDateDays: parseInt(formData.dueDateDays) || 30,
      notes: formData.notes || undefined,
      useQuote: formData.useQuote && formData.quoteId ? true : false,
      quoteId: formData.useQuote && formData.quoteId ? formData.quoteId : undefined,
    };
    onSave(submitData);
  };

  const selectedJobData = selectedJob || jobs.find(j => j.id === formData.jobId);
  // Quotes may not be loaded with jobs, so we'll handle that gracefully
  const availableQuotes = (selectedJobData?.quotes && Array.isArray(selectedJobData.quotes)) 
    ? selectedJobData.quotes.filter(q => q.status === 'accepted') 
    : [];

  return (
    <form onSubmit={handleSubmit} className="generate-invoice-form">
      <div className="form-row">
        <div className="form-group">
          <label>Job *</label>
          <select
            name="jobId"
            value={formData.jobId}
            onChange={handleChange}
            required
          >
            <option value="">Select Job</option>
            {jobs.map(job => (
              <option key={job.id} value={job.id}>
                {job.jobNumber} - {job.customer?.name} ({job.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedJobData && (
        <>
          <div className="form-row">
            <div className="form-group">
              <label>Due Date (Days from now)</label>
              <input
                type="number"
                name="dueDateDays"
                value={formData.dueDateDays}
                onChange={handleChange}
                min="1"
                max="365"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  name="useQuote"
                  checked={formData.useQuote}
                  onChange={handleChange}
                  disabled={availableQuotes.length === 0}
                />
                Use Accepted Quote
              </label>
              {availableQuotes.length === 0 && (
                <small className="form-hint">No accepted quotes available for this job</small>
              )}
            </div>
          </div>

          {formData.useQuote && availableQuotes.length > 0 && (
            <div className="form-row">
              <div className="form-group">
                <label>Quote</label>
                <select
                  name="quoteId"
                  value={formData.quoteId}
                  onChange={handleChange}
                >
                  <option value="">Select Quote</option>
                  {availableQuotes.map(quote => (
                    <option key={quote.id} value={quote.id}>
                      {quote.quoteNumber} - ${parseFloat(quote.total || 0).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label>Notes</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows={4}
              />
            </div>
          </div>
        </>
      )}

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading || !formData.jobId}>
          {loading ? 'Generating...' : 'Generate Invoice'}
        </button>
      </div>
    </form>
  );
}

function InvoiceDetail({ invoice }) {
  if (!invoice) return null;

  const lineItems = invoice.lineItemsJson ? 
    (typeof invoice.lineItemsJson === 'string' ? JSON.parse(invoice.lineItemsJson) : invoice.lineItemsJson) : 
    [];

  return (
    <div className="invoice-detail">
      <div className="detail-section">
        <h3>Invoice Information</h3>
        <div className="detail-grid">
          <div className="detail-item">
            <label>Invoice Number:</label>
            <span>{invoice.invoiceNumber}</span>
          </div>
          <div className="detail-item">
            <label>Status:</label>
            <span className={`status-badge status-${invoice.status?.toLowerCase()}`}>
              {invoice.status}
            </span>
          </div>
          <div className="detail-item">
            <label>Job:</label>
            <span>{invoice.job?.jobNumber || 'N/A'}</span>
          </div>
          <div className="detail-item">
            <label>Customer:</label>
            <span>{invoice.job?.customer?.name || 'N/A'}</span>
          </div>
          <div className="detail-item">
            <label>Due Date:</label>
            <span>{invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : 'N/A'}</span>
          </div>
          <div className="detail-item">
            <label>Issued:</label>
            <span>{invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : 'N/A'}</span>
          </div>
          {invoice.paidAt && (
            <div className="detail-item">
              <label>Paid:</label>
              <span>{new Date(invoice.paidAt).toLocaleDateString()}</span>
            </div>
          )}
        </div>
      </div>

      {lineItems.length > 0 && invoice.showLineItems && (
        <div className="detail-section">
          <h3>Line Items</h3>
          <table className="line-items-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td>{item.description || item.name || 'N/A'}</td>
                  <td>{item.quantity || 'N/A'}</td>
                  <td>${item.unitPrice ? parseFloat(item.unitPrice).toFixed(2) : '0.00'}</td>
                  <td>${item.total ? parseFloat(item.total).toFixed(2) : '0.00'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="detail-section">
        <h3>Pricing</h3>
        <div className="detail-grid">
          <div className="detail-item">
            <label>Subtotal:</label>
            <span>${invoice.subtotal ? parseFloat(invoice.subtotal).toFixed(2) : '0.00'}</span>
          </div>
          <div className="detail-item">
            <label>Tax:</label>
            <span>${invoice.tax ? parseFloat(invoice.tax).toFixed(2) : '0.00'}</span>
          </div>
          <div className="detail-item">
            <label>Total:</label>
            <span className="total-amount">${invoice.total ? parseFloat(invoice.total).toFixed(2) : '0.00'}</span>
          </div>
        </div>
      </div>

      {invoice.notes && (
        <div className="detail-section">
          <h3>Notes</h3>
          <p>{invoice.notes}</p>
        </div>
      )}
    </div>
  );
}

export default InvoicesPage;

