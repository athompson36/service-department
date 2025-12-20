/**
 * Bookkeeping Page
 * AI-powered bookkeeping and financial management
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './BookkeepingPage.css';

const log = logger.withContext('BookkeepingPage');

function BookkeepingPage({ apiKey }) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [trends, setTrends] = useState(null);
  const [payrollSummary, setPayrollSummary] = useState(null);
  const [reportType, setReportType] = useState('profit-loss');
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
      loadTrends();
    }
  }, [apiKey]);

  const loadTrends = async () => {
    try {
      setLoading(true);
      const [trendsData, payrollData] = await Promise.all([
        apiService.getFinancialTrends(12).catch(() => null),
        apiService.getPayrollSummary(startDate, endDate).catch(() => null),
      ]);
      setTrends(trendsData);
      setPayrollSummary(payrollData);
    } catch (error) {
      log.error('Error loading trends', error);
      handleApiError(error, 'Loading financial trends');
    } finally {
      setLoading(false);
    }
  };

  const generateReport = async () => {
    try {
      setLoading(true);
      const data = await apiService.generateFinancialReport(startDate, endDate, reportType);
      setReport(data);
    } catch (error) {
      log.error('Error generating report', error);
      handleApiError(error, 'Generating financial report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bookkeeping-page">
      <div className="page-header">
        <h1 className="text-heading-large">📚 Bookkeeping</h1>
        <p className="text-secondary">AI-powered financial management and reporting</p>
      </div>

      <div className="bookkeeping-content">
        {/* Report Generator */}
        <div className="glass-card">
          <h2 className="text-heading">Generate Financial Report</h2>
          <div className="form-group">
            <label>Report Type</label>
            <select
              className="glass-input"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="profit-loss">Profit & Loss</option>
              <option value="balance-sheet">Balance Sheet</option>
              <option value="cash-flow">Cash Flow</option>
              <option value="expense-summary">Expense Summary</option>
            </select>
          </div>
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
            onClick={generateReport}
            disabled={loading}
          >
            {loading ? 'Generating...' : 'Generate Report'}
          </button>
        </div>

        {/* Report Display */}
        {report && (
          <div className="glass-card">
            <h2 className="text-heading">Report Results</h2>
            <pre className="report-content">{JSON.stringify(report, null, 2)}</pre>
          </div>
        )}

        {/* Financial Trends */}
        {trends && (
          <div className="glass-card">
            <h2 className="text-heading">Financial Trends (Last 12 Months)</h2>
            <pre className="report-content">{JSON.stringify(trends, null, 2)}</pre>
          </div>
        )}

        {/* Payroll Summary */}
        {payrollSummary && (
          <div className="glass-card">
            <h2 className="text-heading">Payroll Summary</h2>
            <div className="payroll-summary-grid">
              <div className="payroll-metric">
                <label>Total Gross Pay</label>
                <div className="payroll-value">${parseFloat(payrollSummary.totalGross || 0).toFixed(2)}</div>
              </div>
              <div className="payroll-metric">
                <label>Total Taxes</label>
                <div className="payroll-value">${parseFloat(payrollSummary.totalTaxes || 0).toFixed(2)}</div>
              </div>
              <div className="payroll-metric">
                <label>Total Deductions</label>
                <div className="payroll-value">${parseFloat(payrollSummary.totalDeductions || 0).toFixed(2)}</div>
              </div>
              <div className="payroll-metric">
                <label>Total Net Pay</label>
                <div className="payroll-value">${parseFloat(payrollSummary.totalNet || 0).toFixed(2)}</div>
              </div>
              <div className="payroll-metric">
                <label>Employee Count</label>
                <div className="payroll-value">{payrollSummary.employeeCount || 0}</div>
              </div>
              <div className="payroll-metric">
                <label>Payroll Runs</label>
                <div className="payroll-value">{payrollSummary.payrollRuns || 0}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default BookkeepingPage;









