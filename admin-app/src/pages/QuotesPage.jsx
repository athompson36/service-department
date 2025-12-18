/**
 * Quotes/Estimates Page
 * View, create, edit, approve, and reject quotes/estimates
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { exportService } from '../services/exportService';
import { notificationService } from '../services/notificationService';
import Modal from '../components/Modal';
import AdvancedSearch from '../components/AdvancedSearch';
import './QuotesPage.css';

function QuotesPage({ apiKey }) {
  const [quotes, setQuotes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [viewingQuote, setViewingQuote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey]);

  const loadData = async () => {
    try {
      const [quotesData, jobsData] = await Promise.all([
        apiService.getQuotes().catch(() => []),
        apiService.getJobs().catch(() => []),
      ]);
      setQuotes(quotesData || []);
      setJobs(jobsData || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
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
      console.error('Error loading quote:', error);
      notificationService.showNotification('Failed to load quote details', 'error');
    }
  };

  const handleView = async (quote) => {
    try {
      const fullQuote = await apiService.getQuote(quote.id);
      setViewingQuote(fullQuote);
      setShowDetailModal(true);
    } catch (error) {
      console.error('Error loading quote:', error);
      notificationService.showNotification('Failed to load quote details', 'error');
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
      console.error('Error approving quote:', error);
      notificationService.showNotification(
        `Failed to approve quote: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
    }
  };

  const handleReject = async (quote) => {
    const reason = window.prompt('Enter rejection reason:');
    if (!reason) return;

    try {
      await apiService.rejectQuote(quote.id, reason);
      notificationService.showNotification('Quote rejected', 'info');
      loadData();
    } catch (error) {
      console.error('Error rejecting quote:', error);
      notificationService.showNotification(
        `Failed to reject quote: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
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
      console.error('Error saving quote:', error);
      notificationService.showNotification(
        `Failed to save quote: ${error.response?.data?.error?.message || error.message}`,
        'error'
      );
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

  const handleExport = (format) => {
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
    return <div className="page-loading">Loading quotes...</div>;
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
              Export CSV
            </button>
            <button onClick={() => handleExport('json')} className="glass-button glass-button-secondary">
              Export JSON
            </button>
          </div>
        </div>
      </div>

      <AdvancedSearch
        fields={searchFilters}
        onSearch={({ searchTerm: term, filters: newFilters }) => {
          setSearchTerm(term);
          setFilters(newFilters);
        }}
        initialFilters={filters}
      />

      <div className="quotes-table-container glass-card">
        <table className="quotes-table">
          <thead>
            <tr>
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
        title={`Quote ${viewingQuote?.quoteNumber}`}
        size="large"
      >
        <QuoteDetail quote={viewingQuote} />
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
  };

  const handleSubmit = (e) => {
    e.preventDefault();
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
          >
            <option value="">Select Job</option>
            {jobs.map(job => (
              <option key={job.id} value={job.id}>
                {job.jobNumber} - {job.customer?.name}
              </option>
            ))}
          </select>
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
          />
        </div>
        <div className="form-group">
          <label>Tax</label>
          <input
            type="number"
            step="0.01"
            name="tax"
            value={formData.tax}
            onChange={handleChange}
          />
        </div>
        <div className="form-group">
          <label>Total</label>
          <input
            type="number"
            step="0.01"
            name="total"
            value={formData.total}
            onChange={handleChange}
          />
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




