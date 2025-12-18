/**
 * Payments Page
 * View and manage customer payments and supplier payment schedules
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
import './PaymentsPage.css';

const log = logger.withContext('PaymentsPage');

function PaymentsPage({ apiKey }) {
  const [activeTab, setActiveTab] = useState('scheduled'); // 'scheduled', 'customer', 'cashflow'
  const [scheduledPayments, setScheduledPayments] = useState([]);
  const [customerPayments, setCustomerPayments] = useState([]);
  const [cashFlow, setCashFlow] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRecordPaymentModal, setShowRecordPaymentModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({});

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadData();
  }, [apiKey, activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'scheduled') {
        const response = await apiService.getScheduledSupplierPayments();
        setScheduledPayments(response?.data?.data || response?.data || []);
      } else if (activeTab === 'customer') {
        // Customer payments are stored in invoices with paidAt date
        const invoicesData = await apiService.getInvoices().catch(() => []);
        setInvoices(invoicesData || []);
        setCustomerPayments(
          invoicesData.filter(inv => inv.status === 'paid' && inv.paidAt)
        );
      } else if (activeTab === 'cashflow') {
        const cashFlowData = await apiService.getCashFlow();
        setCashFlow(cashFlowData);
      }
      setLoading(false);
    } catch (error) {
      log.error('Error loading data', error);
      handleApiError(error, 'Loading payments data');
      setLoading(false);
    }
  };

  const handleRecordPayment = async (formData) => {
    setSaving(true);
    try {
      await apiService.recordCustomerPayment(formData);
      notificationService.showNotification('Payment recorded successfully', 'success');
      setShowRecordPaymentModal(false);
      loadData();
    } catch (error) {
      log.error('Error recording payment', error);
      handleApiError(error, 'Recording payment');
    } finally {
      setSaving(false);
    }
  };

  const handleUnschedule = async (payment) => {
    if (!window.confirm(`Unschedule payment to ${payment.supplier?.name}?`)) {
      return;
    }

    try {
      await apiService.unscheduleSupplierPayment(payment.id);
      notificationService.showNotification('Payment unscheduled successfully', 'success');
      loadData();
    } catch (error) {
      log.error('Error unscheduling payment', error);
      handleApiError(error, 'Unscheduling payment');
    }
  };

  const handleExport = (format) => {
    let exportData = [];
    let filename = '';

    if (activeTab === 'scheduled') {
      if (scheduledPayments.length === 0) {
        notificationService.showNotification('No scheduled payments to export', 'warning');
        return;
      }
      exportData = scheduledPayments.map(payment => ({
        'Supplier': payment.supplier?.name || 'N/A',
        'Invoice Number': payment.invoiceNumber || 'N/A',
        'Amount': payment.amount ? `$${parseFloat(payment.amount).toFixed(2)}` : 'N/A',
        'Due Date': payment.dueDate ? new Date(payment.dueDate).toLocaleDateString() : 'N/A',
        'Job': payment.po?.job?.jobNumber || 'N/A',
        'Customer': payment.po?.job?.customer?.name || 'N/A',
        'Status': payment.status || 'N/A',
      }));
      filename = `scheduled-payments-${Date.now()}.${format}`;
    } else if (activeTab === 'customer') {
      if (customerPayments.length === 0) {
        notificationService.showNotification('No customer payments to export', 'warning');
        return;
      }
      exportData = customerPayments.map(invoice => ({
        'Invoice Number': invoice.invoiceNumber || 'N/A',
        'Customer': invoice.job?.customer?.name || 'N/A',
        'Job': invoice.job?.jobNumber || 'N/A',
        'Amount': invoice.total ? `$${parseFloat(invoice.total).toFixed(2)}` : 'N/A',
        'Paid Date': invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : 'N/A',
        'Issued Date': invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : 'N/A',
      }));
      filename = `customer-payments-${Date.now()}.${format}`;
    }

    if (format === 'csv') {
      exportService.exportToCsv(exportData, filename);
    } else if (format === 'json') {
      exportService.exportToJson(exportData, filename);
    }
  };

  const filteredScheduledPayments = scheduledPayments.filter(payment => {
    const matchesSearch = !searchTerm ||
      payment.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.po?.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesSearch;
  });

  const filteredCustomerPayments = customerPayments.filter(invoice => {
    const matchesSearch = !searchTerm ||
      invoice.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.job?.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.job?.jobNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesSearch;
  });

  const scheduledTotal = scheduledPayments.reduce((sum, p) => 
    sum + parseFloat(p.amount?.toString() || 0), 0
  );

  const customerTotal = customerPayments.reduce((sum, inv) => 
    sum + parseFloat(inv.total?.toString() || 0), 0
  );

  if (loading && activeTab === 'cashflow' && !cashFlow) {
    return <div className="page-loading">Loading cash flow data...</div>;
  }

  return (
    <div className="payments-page">
      <div className="page-header">
        <h1>Payments</h1>
        <div className="header-actions">
          {activeTab === 'customer' && (
            <button 
              onClick={() => setShowRecordPaymentModal(true)} 
              className="glass-button glass-button-primary"
            >
              + Record Payment
            </button>
          )}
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

      <div className="payments-tabs">
        <button
          className={`tab-button ${activeTab === 'scheduled' ? 'active' : ''}`}
          onClick={() => setActiveTab('scheduled')}
        >
          Scheduled Payments
          {scheduledPayments.length > 0 && (
            <span className="tab-badge">{scheduledPayments.length}</span>
          )}
        </button>
        <button
          className={`tab-button ${activeTab === 'customer' ? 'active' : ''}`}
          onClick={() => setActiveTab('customer')}
        >
          Customer Payments
          {customerPayments.length > 0 && (
            <span className="tab-badge">{customerPayments.length}</span>
          )}
        </button>
        <button
          className={`tab-button ${activeTab === 'cashflow' ? 'active' : ''}`}
          onClick={() => setActiveTab('cashflow')}
        >
          Cash Flow
        </button>
      </div>

      {activeTab === 'scheduled' && (
        <>
          <div className="summary-card glass-card">
            <div className="summary-item">
              <label>Total Scheduled</label>
              <span className="summary-value">${scheduledTotal.toFixed(2)}</span>
            </div>
            <div className="summary-item">
              <label>Count</label>
              <span className="summary-value">{scheduledPayments.length}</span>
            </div>
          </div>

          <AdvancedSearch
            onSearch={({ searchTerm: term }) => {
              setSearchTerm(term);
            }}
            placeholder="Search by supplier, invoice, or job..."
          />

          <div className="payments-table-container glass-card">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Invoice #</th>
                  <th>Amount</th>
                  <th>Due Date</th>
                  <th>Job</th>
                  <th>Customer</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredScheduledPayments.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="empty-state">
                      No scheduled payments found
                    </td>
                  </tr>
                ) : (
                  filteredScheduledPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{payment.supplier?.name || 'N/A'}</td>
                      <td>{payment.invoiceNumber || 'N/A'}</td>
                      <td>${parseFloat(payment.amount?.toString() || 0).toFixed(2)}</td>
                      <td>
                        {payment.dueDate ? new Date(payment.dueDate).toLocaleDateString() : 'N/A'}
                      </td>
                      <td>{payment.po?.job?.jobNumber || 'N/A'}</td>
                      <td>{payment.po?.job?.customer?.name || 'N/A'}</td>
                      <td>
                        <div className="table-actions">
                          <button 
                            onClick={() => handleUnschedule(payment)} 
                            className="icon-button" 
                            title="Unschedule"
                          >
                            ⏸️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'customer' && (
        <>
          <div className="summary-card glass-card">
            <div className="summary-item">
              <label>Total Received</label>
              <span className="summary-value">${customerTotal.toFixed(2)}</span>
            </div>
            <div className="summary-item">
              <label>Count</label>
              <span className="summary-value">{customerPayments.length}</span>
            </div>
          </div>

          <AdvancedSearch
            onSearch={({ searchTerm: term }) => {
              setSearchTerm(term);
            }}
            placeholder="Search by invoice, customer, or job..."
          />

          <div className="payments-table-container glass-card">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer</th>
                  <th>Job</th>
                  <th>Amount</th>
                  <th>Paid Date</th>
                  <th>Issued Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomerPayments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-state">
                      No customer payments found
                    </td>
                  </tr>
                ) : (
                  filteredCustomerPayments.map((invoice) => (
                    <tr key={invoice.id}>
                      <td>{invoice.invoiceNumber}</td>
                      <td>{invoice.job?.customer?.name || 'N/A'}</td>
                      <td>{invoice.job?.jobNumber || 'N/A'}</td>
                      <td>${parseFloat(invoice.total?.toString() || 0).toFixed(2)}</td>
                      <td>
                        {invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString() : 'N/A'}
                      </td>
                      <td>
                        {invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString() : 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === 'cashflow' && cashFlow && (
        <div className="cashflow-container">
          <div className="cashflow-summary glass-card">
            <h3>Cash Flow Summary</h3>
            <div className="cashflow-grid">
              <div className="cashflow-item">
                <label>Total Incoming</label>
                <span className="cashflow-positive">
                  ${cashFlow.totalIncoming?.toFixed(2) || '0.00'}
                </span>
              </div>
              <div className="cashflow-item">
                <label>Total Outgoing</label>
                <span className="cashflow-negative">
                  ${cashFlow.totalOutgoing?.toFixed(2) || '0.00'}
                </span>
              </div>
              <div className="cashflow-item">
                <label>Net Cash Flow</label>
                <span className={`cashflow-net ${(cashFlow.netCashFlow || 0) >= 0 ? 'positive' : 'negative'}`}>
                  ${cashFlow.netCashFlow?.toFixed(2) || '0.00'}
                </span>
              </div>
            </div>
          </div>

          {cashFlow.projectedPayments && cashFlow.projectedPayments.length > 0 && (
            <div className="cashflow-projected glass-card">
              <h3>Projected Payments</h3>
              <table className="payments-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {cashFlow.projectedPayments.map((payment, idx) => (
                    <tr key={idx}>
                      <td>{new Date(payment.date).toLocaleDateString()}</td>
                      <td>{payment.type}</td>
                      <td>{payment.description}</td>
                      <td className={payment.type === 'incoming' ? 'cashflow-positive' : 'cashflow-negative'}>
                        {payment.type === 'incoming' ? '+' : '-'}${parseFloat(payment.amount?.toString() || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={showRecordPaymentModal}
        onClose={() => setShowRecordPaymentModal(false)}
        title="Record Customer Payment"
        size="medium"
      >
        <RecordPaymentForm
          invoices={invoices.filter(inv => inv.status === 'sent')}
          onSave={handleRecordPayment}
          onCancel={() => setShowRecordPaymentModal(false)}
          loading={saving}
        />
      </Modal>
    </div>
  );
}

function RecordPaymentForm({ invoices, onSave, onCancel, loading }) {
  const [formData, setFormData] = useState({
    invoiceId: '',
    amount: '',
    paymentMethod: 'check',
    notes: '',
  });

  const [errors, setErrors] = useState({});

  const selectedInvoice = invoices.find(inv => inv.id === formData.invoiceId);
  const invoiceTotal = selectedInvoice ? parseFloat(selectedInvoice.total?.toString() || 0) : 0;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const schema = {
      invoiceId: [(v) => validateRequired(v, 'Invoice')],
      amount: [
        (v) => validateRequired(v, 'Amount'),
        (v) => {
          const numResult = validateNumber(v, { min: 0.01, required: true });
          if (!numResult.valid) return numResult;
          const amount = parseFloat(v);
          if (invoiceTotal > 0 && amount > invoiceTotal) {
            return { valid: false, error: `Amount cannot exceed invoice total of $${invoiceTotal.toFixed(2)}` };
          }
          return { valid: true };
        },
      ],
      paymentMethod: [(v) => validateRequired(v, 'Payment Method')],
    };
    
    const result = validateForm(formData, schema);
    setErrors(result.errors);
    return result.valid;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      const submitData = {
        invoiceId: formData.invoiceId,
        amount: parseFloat(formData.amount),
        paymentMethod: formData.paymentMethod,
        notes: formData.notes || undefined,
      };

      onSave(submitData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="record-payment-form">
      <div className="form-row">
        <div className="form-group">
          <label>Invoice *</label>
          <select
            name="invoiceId"
            value={formData.invoiceId}
            onChange={handleChange}
            required
            className={errors.invoiceId ? 'error' : ''}
          >
            <option value="">Select Invoice</option>
            {invoices.map(invoice => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.invoiceNumber} - {invoice.job?.customer?.name} - ${parseFloat(invoice.total?.toString() || 0).toFixed(2)}
              </option>
            ))}
          </select>
          {errors.invoiceId && <span className="error-message">{errors.invoiceId}</span>}
        </div>
      </div>

      {selectedInvoice && (
        <div className="form-info">
          <p>Invoice Total: <strong>${invoiceTotal.toFixed(2)}</strong></p>
        </div>
      )}

      <div className="form-row">
        <div className="form-group">
          <label>Amount *</label>
          <input
            type="number"
            step="0.01"
            name="amount"
            value={formData.amount}
            onChange={handleChange}
            required
            max={invoiceTotal}
            className={errors.amount ? 'error' : ''}
          />
          {errors.amount && <span className="error-message">{errors.amount}</span>}
        </div>
        <div className="form-group">
          <label>Payment Method *</label>
          <select
            name="paymentMethod"
            value={formData.paymentMethod}
            onChange={handleChange}
            required
            className={errors.paymentMethod ? 'error' : ''}
          >
            <option value="check">Check</option>
            <option value="cash">Cash</option>
            <option value="credit_card">Credit Card</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Notes</label>
          <textarea
            name="notes"
            value={formData.notes}
            onChange={handleChange}
            rows={3}
          />
        </div>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel} className="glass-button glass-button-secondary" disabled={loading}>
          Cancel
        </button>
        <button type="submit" className="glass-button glass-button-primary" disabled={loading}>
          {loading ? 'Recording...' : 'Record Payment'}
        </button>
      </div>
    </form>
  );
}

export default PaymentsPage;

