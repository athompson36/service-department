/**
 * Quotes/Estimates Page
 * View, create, edit, approve, and reject quotes/estimates
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import { validateRequired, validateNumber, validateForm } from '../utils/validation';
import logger from '../services/logger';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import BulkActionsBar from '../components/BulkActionsBar';
import './QuotesPage.css';

const log = logger.withContext('QuotesPage');

function QuotesPage({ apiKey }) {
  const [quotes, setQuotes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [viewingQuote, setViewingQuote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});
  const [selectedQuotes, setSelectedQuotes] = useState(new Set());
  const [bulkOperationLoading, setBulkOperationLoading] = useState(false);
  const [rejectingQuote, setRejectingQuote] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [quotesData, jobsData] = await Promise.all([
        apiService.getQuotes().catch(() => []),
        apiService.getJobs().catch(() => []),
      ]);
      // Handle paginated response
      const quotes = quotesData?.data || quotesData || [];
      setQuotes(Array.isArray(quotes) ? quotes : []);
      setJobs(jobsData?.data || jobsData || []);
      setSelectedQuotes(new Set()); // Clear selections on reload
    } catch (err) {
      log.error('Error loading data', err);
      setError(err);
      handleApiError(err, 'Loading quotes');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingQuote(null);
    setShowModal(true);
  };

  const handleEdit = async (quote) => {
    try {
      const fullQuote = await apiService.getQuote(quote.id);
      setEditingQuote(fullQuote);
      setShowModal(true);
    } catch (error) {
      log.error('Error loading quote', error);
      handleApiError(error, 'Loading quote details');
    }
  };

  const handleView = async (quote) => {
    try {
      const fullQuote = await apiService.getQuote(quote.id);
      setViewingQuote(fullQuote);
      setShowDetailModal(true);
    } catch (error) {
      log.error('Error loading quote', error);
      handleApiError(error, 'Loading quote details');
    }
  };

  const handleApprove = async (quote) => {
    if (!window.confirm(`Approve quote ${quote.quoteNumber}?`)) {
      return;
    }

    try {
      await apiService.approveQuote(quote.id);
      notificationService.showNotification('Quote approved successfully', 'success');
      loadData();
    } catch (error) {
      log.error('Error approving quote', error);
      handleApiError(error, 'Approving quote');
    }
  };

  const handleReject = (quote) => {
    setRejectingQuote(quote);
    setRejectReason('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectingQuote || !rejectReason.trim()) {
      notificationService.showNotification('Please provide a rejection reason', 'warning');
      return;
    }

    setSaving(true);
    try {
      await apiService.rejectQuote(rejectingQuote.id, rejectReason.trim());
      notificationService.showNotification('Quote rejected', 'info');
      setRejectingQuote(null);
      setRejectReason('');
      loadData();
    } catch (error) {
      log.error('Error rejecting quote', error);
      handleApiError(error, 'Rejecting quote');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (formData) => {
    setSaving(true);
    try {
      if (editingQuote) {
        await apiService.updateQuote(editingQuote.id, formData);
        notificationService.showNotification('Quote updated successfully', 'success');
      } else {
        await apiService.createQuote(formData);
        notificationService.showNotification('Quote created successfully', 'success');
      }
      setShowModal(false);
      setEditingQuote(null);
      loadData();
    } catch (error) {
      log.error('Error saving quote', error);
      handleApiError(error, 'Saving quote');
    } finally {
      setSaving(false);
    }
  };

  const filteredQuotes = quotes.filter(quote => {
    const matchesSearch = !searchTerm ||
      quote.quoteNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      quote.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      quote.job?.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = !filters.status || quote.status?.toLowerCase() === filters.status.toLowerCase();
    
    return matchesSearch && matchesStatus;
  });

  const handleExport = async (format) => {
    try {
      // Use backend export endpoint if available
      const blob = await apiService.exportQuotes(format, { search: searchTerm, ...filters });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `quotes-${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      notificationService.showNotification(`Quotes exported to ${format.toUpperCase()}`, 'success');
    } catch (err) {
      log.error('Error exporting quotes', err);
      // Fallback to client-side export
      if (filteredQuotes.length === 0) {
        notificationService.showNotification('No quotes to export', 'warning');
        return;
      }

      const exportData = filteredQuotes.map(quote => ({
        'Quote Number': quote.quoteNumber || '',
        'Job': quote.job?.jobNumber || 'N/A',
        'Customer': quote.job?.customer?.name || 'N/A',
        'Status': quote.status || '',
        'Total': quote.total ? `$${parseFloat(quote.total).toFixed(2)}` : 'N/A',
        'Created': new Date(quote.createdAt).toLocaleDateString(),
      }));

      if (format === 'csv') {
        exportService.exportToCsv(exportData, `quotes-${Date.now()}.csv`);
      } else if (format === 'json') {
        exportService.exportToJson(exportData, `quotes-${Date.now()}.json`);
      }
    }
  };

  // Bulk operations
  const handleSelectQuote = (quoteId) => {
    const newSelected = new Set(selectedQuotes);
    if (newSelected.has(quoteId)) {
      newSelected.delete(quoteId);
    } else {
      newSelected.add(quoteId);
    }
    setSelectedQuotes(newSelected);
  };

  const handleBulkDelete = async () => {
    if (selectedQuotes.size === 0) return;
    
    if (!window.confirm(`Are you sure you want to delete ${selectedQuotes.size} quote(s)?`)) {
      return;
    }

    try {
      setBulkOperationLoading(true);
      const ids = Array.from(selectedQuotes);
      await apiService.bulkDeleteQuotes(ids);
      notificationService.showNotification(`${ids.length} quote(s) deleted successfully`, 'success');
      setSelectedQuotes(new Set());
      loadData();
    } catch (err) {
      log.error('Error bulk deleting quotes', err);
      handleApiError(err, 'Bulk deleting quotes');
    } finally {
      setBulkOperationLoading(false);
    }
  };

  const handleBulkExport = () => {
    if (selectedQuotes.size === 0) {
      notificationService.showNotification('Please select quotes to export', 'warning');
      return;
    }

    const selectedData = filteredQuotes.filter(q => selectedQuotes.has(q.id));
    const exportData = selectedData.map(quote => ({
      'Quote Number': quote.quoteNumber || '',
      'Job': quote.job?.jobNumber || 'N/A',
      'Customer': quote.job?.customer?.name || 'N/A',
      'Status': quote.status || '',
    }));

    exportService.exportToCsv(exportData, `quotes-selected-${Date.now()}.csv`);
    notificationService.showNotification(`${selectedData.length} quote(s) exported`, 'success');
  };

  const searchFilters = [
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'draft', label: 'Draft' },
        { value: 'sent', label: 'Sent' },
        { value: 'accepted', label: 'Accepted' },
        { value: 'rejected', label: 'Rejected' },
        { value: 'expired', label: 'Expired' },
      ],
    },
  ];

  if (loading) {
    return <LoadingState message="Loading quotes..." />;
  }

  if (error) {
    return <ErrorState error={error} onRetry={loadData} />;
  }

  return (
    <div className="quotes-page">
      <div className="page-header">
        <h1>Quotes & Estimates</h1>
        <div className="header-actions">
          <button onClick={handleAdd} className="glass-button glass-button-primary">
            + Create Quote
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
        searchTestId="quote-search-input"
        placeholder="Search quotes by number, job, or customer..."
      />

      {selectedQuotes.size > 0 && (
        <BulkActionsBar
          selectedCount={selectedQuotes.size}
          totalCount={filteredQuotes.length}
          onSelectAll={() => {
            if (selectedQuotes.size === filteredQuotes.length) {
              setSelectedQuotes(new Set());
            } else {
              setSelectedQuotes(new Set(filteredQuotes.map(q => q.id)));
            }
          }}
          onDeselectAll={() => setSelectedQuotes(new Set())}
          onBulkDelete={handleBulkDelete}
          onBulkExport={handleBulkExport}
          isAllSelected={selectedQuotes.size === filteredQuotes.length}
          isIndeterminate={selectedQuotes.size > 0 && selectedQuotes.size < filteredQuotes.length}
        />
      )}

      {filteredQuotes.length === 0 ? (
        <EmptyState
          icon="💰"
          title="No quotes found"
          message={searchTerm || Object.keys(filters).length > 0 
            ? "Try adjusting your search or filters" 
            : "Get started by creating your first quote"}
          actionLabel="+ Create Quote"
          onAction={handleAdd}
        />
      ) : (
        <div className="quotes-table-container glass-card">
          <table className="quotes-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    checked={selectedQuotes.size === filteredQuotes.length && filteredQuotes.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedQuotes(new Set(filteredQuotes.map(q => q.id)));
                      } else {
                        setSelectedQuotes(new Set());
                      }
                    }}
                  />
                </th>
                <th>Quote #</th>
                <th>Job</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Total</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredQuotes.map((quote) => (
                <tr key={quote.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedQuotes.has(quote.id)}
                      onChange={() => handleSelectQuote(quote.id)}
                    />
                  </td>
                  <td>{quote.quoteNumber}</td>
                <td>{quote.job?.jobNumber || 'N/A'}</td>
                <td>{quote.job?.customer?.name || 'N/A'}</td>
                <td>
                  <span className={`status-badge status-${quote.status?.toLowerCase()}`}>
                    {quote.status}
                  </span>
                </td>
                <td>{quote.total ? `$${parseFloat(quote.total).toFixed(2)}` : 'N/A'}</td>
                <td>{new Date(quote.createdAt).toLocaleDateString()}</td>
                <td>
                  <div className="table-actions">
                    <button onClick={() => handleView(quote)} className="icon-button" title="View">
                      👁️
                    </button>
                    <button onClick={() => handleEdit(quote)} className="icon-button" title="Edit">
                      ✏️
                    </button>
                    {quote.status === 'sent' && (
                      <>
                        <button onClick={() => handleApprove(quote)} className="icon-button" title="Approve">
                          ✅
                        </button>
                        <button onClick={() => handleReject(quote)} className="icon-button" title="Reject">
                          ❌
                        </button>
                      </>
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
          setEditingQuote(null);
        }}
        title={editingQuote ? 'Edit Quote' : 'Create New Quote'}
        size="large"
      >
        <QuoteForm
          quote={editingQuote}
          jobs={jobs}
          onSave={handleSave}
          onCancel={() => {
            setShowModal(false);
            setEditingQuote(null);
          }}
          loading={saving}
        />
      </Modal>

      <Modal
        isOpen={showDetailModal}
        onClose={() => {
          setShowDetailModal(false);
          setViewingQuote(null);
        }}
        title={`Quote ${viewingQuote?.quoteNumber || ''}`}
        size="large"
      >
        <QuoteDetail quote={viewingQuote} />
      </Modal>

      <Modal
        isOpen={Boolean(rejectingQuote)}
        onClose={() => {
          setRejectingQuote(null);
          setRejectReason('');
        }}
        title={`Reject Quote ${rejectingQuote?.quoteNumber || ''}`}
        size="small"
      >
        <form onSubmit={handleConfirmReject} data-testid="reject-quote-form">
          <div className="form-group">
            <label htmlFor="reject-reason-input">Rejection Reason *</label>
            <textarea
              id="reject-reason-input"
              name="rejectReason"
              data-testid="reject-reason-input"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejecting this quote..."
              rows={3}
              required
            />
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="glass-button glass-button-secondary"
              onClick={() => {
                setRejectingQuote(null);
                setRejectReason('');
              }}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="glass-button glass-button-danger"
              data-testid="confirm-reject-button"
              disabled={saving || !rejectReason.trim()}
            >
              {saving ? 'Rejecting...' : 'Reject Quote'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function QuoteForm({ quote, jobs, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    jobId: '',
    subtotal: '',
    tax: '',
    total: '',
    laborHours: '',
    laborRate: '',
    materialMarkup: '',
    serviceFee: '',
    minimumCharge: '',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (quote) {
      setFormData({
        jobId: quote.jobId || '',
        subtotal: quote.subtotal ? parseFloat(quote.subtotal).toFixed(2) : '',
        tax: quote.tax ? parseFloat(quote.tax).toFixed(2) : '',
        total: quote.total ? parseFloat(quote.total).toFixed(2) : '',
        laborHours: quote.laborHours?.toString() || '',
        laborRate: quote.laborRate ? parseFloat(quote.laborRate).toFixed(2) : '',
        materialMarkup: quote.materialMarkup ? parseFloat(quote.materialMarkup).toFixed(2) : '',
        serviceFee: quote.serviceFee ? parseFloat(quote.serviceFee).toFixed(2) : '',
        minimumCharge: quote.minimumCharge ? parseFloat(quote.minimumCharge).toFixed(2) : '',
        notes: quote.notes || '',
      });
    }
  }, [quote]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      jobId: [(v) => validateRequired(v, 'Job')],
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
        laborHours: formData.laborHours ? parseFloat(formData.laborHours) : null,
        laborRate: formData.laborRate ? parseFloat(formData.laborRate) : null,
        materialMarkup: formData.materialMarkup ? parseFloat(formData.materialMarkup) : null,
        serviceFee: formData.serviceFee ? parseFloat(formData.serviceFee) : null,
        minimumCharge: formData.minimumCharge ? parseFloat(formData.minimumCharge) : null,
      };
      onSave(submitData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="quote-form">
      <div className="form-row">
        <div className="form-group">
          <label>Job *</label>
          <select
            name="jobId"
            value={formData.jobId}
            onChange={handleChange}
            required
            disabled={!!quote}
            className={errors.jobId ? 'error' : ''}
          >
            <option value="">Select Job</option>
            {jobs.map(job => (
              <option key={job.id} value={job.id}>
                {job.jobNumber} - {job.customer?.name}
              </option>
            ))}
          </select>
          {errors.jobId && <span className="error-message">{errors.jobId}</span>}
        </div>
      </div>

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
          <label>Labor Hours</label>
          <input
            type="number"
            step="0.5"
            name="laborHours"
            value={formData.laborHours}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Labor Rate</label>
          <input
            type="number"
            step="0.01"
            name="laborRate"
            value={formData.laborRate}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Material Markup %</label>
          <input
            type="number"
            step="0.01"
            name="materialMarkup"
            value={formData.materialMarkup}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Service Fee</label>
          <input
            type="number"
            step="0.01"
            name="serviceFee"
            value={formData.serviceFee}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Minimum Charge</label>
          <input
            type="number"
            step="0.01"
            name="minimumCharge"
            value={formData.minimumCharge}
            onChange={handleChange}
          />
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
          {loading ? 'Saving...' : quote ? 'Update Quote' : 'Create Quote'}
        </button>
      </div>
    </form>
  );
}

function QuoteDetail({ quote }) {
  if (!quote) return null;

  return (
    <div className="quote-detail">
      <div className="detail-section">
        <h3>Quote Information</h3>
        <div className="detail-grid">
          <div className="detail-item">
            <label>Quote Number:</label>
            <span>{quote.quoteNumber}</span>
          </div>
          <div className="detail-item">
            <label>Status:</label>
            <span className={`status-badge status-${quote.status?.toLowerCase()}`}>
              {quote.status}
            </span>
          </div>
          <div className="detail-item">
            <label>Job:</label>
            <span>{quote.job?.jobNumber || 'N/A'}</span>
          </div>
          <div className="detail-item">
            <label>Customer:</label>
            <span>{quote.job?.customer?.name || 'N/A'}</span>
          </div>
        </div>
      </div>

      <div className="detail-section">
        <h3>Pricing</h3>
        <div className="detail-grid">
          <div className="detail-item">
            <label>Subtotal:</label>
            <span>${quote.subtotal ? parseFloat(quote.subtotal).toFixed(2) : '0.00'}</span>
          </div>
          <div className="detail-item">
            <label>Tax:</label>
            <span>${quote.tax ? parseFloat(quote.tax).toFixed(2) : '0.00'}</span>
          </div>
          <div className="detail-item">
            <label>Total:</label>
            <span className="total-amount">${quote.total ? parseFloat(quote.total).toFixed(2) : '0.00'}</span>
          </div>
        </div>
      </div>

      {quote.notes && (
        <div className="detail-section">
          <h3>Notes</h3>
          <p>{quote.notes}</p>
        </div>
      )}
    </div>
  );
}

export default QuotesPage;






