/**
 * Tax Management Page
 * AI-powered tax calculations and management
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './TaxPage.css';

const log = logger.withContext('TaxPage');

function TaxPage({ apiKey }) {
  const [loading, setLoading] = useState(false);
  const [taxSummary, setTaxSummary] = useState(null);
  const [payrollTaxSummary, setPayrollTaxSummary] = useState(null);
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
      loadPayrollTaxSummary();
    }
  }, [apiKey, startDate, endDate]);

  const generateTaxSummary = async () => {
    try {
      setLoading(true);
      const data = await apiService.generateTaxSummary(startDate, endDate);
      setTaxSummary(data);
    } catch (error) {
      log.error('Error generating tax summary', error);
      handleApiError(error, 'Generating tax summary');
    } finally {
      setLoading(false);
    }
  };

  const loadPayrollTaxSummary = async () => {
    try {
      const data = await apiService.getPayrollTaxSummary(startDate, endDate);
      setPayrollTaxSummary(data);
    } catch (error) {
      log.error('Error loading payroll tax summary', error);
      // Don't show error, just log it
    }
  };

  const prepareTaxDocument = async (documentType) => {
    try {
      setLoading(true);
      const year = new Date().getFullYear();
      const data = await apiService.prepareTaxDocument(documentType, year);
      alert(`${documentType} prepared successfully!`);
      log.debug('Tax Document prepared', data);
    } catch (error) {
      log.error('Error preparing tax document', error);
      handleApiError(error, 'Preparing tax document');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tax-page">
      <div className="page-header">
        <h1 className="text-heading-large">💰 Tax Management</h1>
        <p className="text-secondary">AI-powered tax calculations and filing management</p>
      </div>

      <div className="tax-content">
        {/* Tax Summary Generator */}
        <div className="glass-card">
          <h2 className="text-heading">Generate Tax Summary</h2>
          <div className="form-row">
            <div className="form-group">
              <label>Start Date</label>
              <input
                type="date"
                className="glass-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>End Date</label>
              <input
                type="date"
                className="glass-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <button
            className="glass-button glass-button-primary"
            onClick={generateTaxSummary}
            disabled={loading}
          >
            {loading ? 'Generating...' : 'Generate Tax Summary'}
          </button>
        </div>

        {/* Tax Summary Display */}
        {taxSummary && (
          <div className="glass-card">
            <h2 className="text-heading">Tax Summary</h2>
            <div className="tax-summary-grid">
              <div className="tax-metric">
                <label>Total Sales Tax</label>
                <div className="tax-value">${taxSummary.totalSalesTax?.toFixed(2) || '0.00'}</div>
              </div>
              <div className="tax-metric">
                <label>Estimated Income Tax</label>
                <div className="tax-value">${taxSummary.totalIncomeTax?.toFixed(2) || '0.00'}</div>
              </div>
              <div className="tax-metric">
                <label>Deductible Expenses</label>
                <div className="tax-value">${taxSummary.deductibleExpenses?.toFixed(2) || '0.00'}</div>
              </div>
              <div className="tax-metric">
                <label>Estimated Tax Liability</label>
                <div className="tax-value">${taxSummary.estimatedTaxLiability?.toFixed(2) || '0.00'}</div>
              </div>
            </div>
          </div>
        )}

        {/* Tax Document Preparation */}
        <div className="glass-card">
          <h2 className="text-heading">Prepare Tax Documents</h2>
          <div className="document-buttons">
            <button
              className="glass-button glass-button-secondary"
              onClick={() => prepareTaxDocument('1099')}
              disabled={loading}
            >
              Prepare 1099 Forms
            </button>
            <button
              className="glass-button glass-button-secondary"
              onClick={() => prepareTaxDocument('quarterly-estimate')}
              disabled={loading}
            >
              Prepare Quarterly Estimate
            </button>
            <button
              className="glass-button glass-button-secondary"
              onClick={() => prepareTaxDocument('tax-summary')}
              disabled={loading}
            >
              Prepare Tax Summary
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TaxPage;









