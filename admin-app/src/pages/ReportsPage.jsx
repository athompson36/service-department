/**
 * Reports Page
 * Generate and view financial, operational, and analytical reports
 */

import React, { useState } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import CustomReportBuilder from '../components/CustomReportBuilder';
import './ReportsPage.css';

const log = logger.withContext('ReportsPage');

function ReportsPage({ apiKey }) {
  const [activeTab, setActiveTab] = useState('financial');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportType, setReportType] = useState('revenue');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customReportData, setCustomReportData] = useState(null);

  React.useEffect(() => {
    apiService.setApiKey(apiKey);
    // Set default date range (last 30 days)
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  }, [apiKey]);

  const generateReport = async () => {
    if (!startDate || !endDate) {
      notificationService.showNotification('Please select start and end dates', 'warning');
      return;
    }

    setLoading(true);
    setError(null);
    setReportData(null);

    try {
      let data;
      const filters = { startDate, endDate };

      switch (reportType) {
        case 'revenue':
          data = await apiService.getRevenueReport(filters);
          break;
        case 'expenses':
          data = await apiService.getExpenseReport(filters);
          break;
        case 'profit-loss':
          data = await apiService.getProfitLossReport(filters);
          break;
        case 'cash-flow':
          data = await apiService.getCashFlowReport(filters);
          break;
        case 'tax':
          data = await apiService.getTaxReport(filters);
          break;
        case 'customers':
          data = await apiService.getCustomerReport(filters);
          break;
        case 'schedule':
          data = await apiService.getScheduleReport(filters);
          break;
        case 'jobs':
          data = await apiService.getJobCompletionReport(filters);
          break;
        case 'materials':
          data = await apiService.getMaterialUsageReport(filters);
          break;
        default:
          throw new Error('Invalid report type');
      }

      setReportData(data);
      notificationService.showNotification('Report generated successfully', 'success');
    } catch (err) {
      log.error('Error generating report', err);
      const handled = handleApiError(err, 'Generating report');
      setError(typeof handled === 'string' ? handled : (handled?.error || err?.message || 'Failed to generate report'));
    } finally {
      setLoading(false);
    }
  };

  const exportReport = (format) => {
    if (!reportData) {
      notificationService.showNotification('No report data to export', 'warning');
      return;
    }

    // Use export service if available
    const { exportService } = require('../services/exportService');
    const exportData = JSON.stringify(reportData, null, 2);

    if (format === 'json') {
      exportService.exportToJson(JSON.parse(exportData), `report-${reportType}-${Date.now()}.json`);
    } else if (format === 'csv') {
      // Convert to CSV format (simplified)
      const csv = convertToCSV(reportData);
      exportService.exportToCsv([{ data: csv }], `report-${reportType}-${Date.now()}.csv`);
    }
  };

  const convertToCSV = (data) => {
    // Simple CSV conversion - would need more sophisticated logic for nested objects
    return JSON.stringify(data);
  };

  return (
    <div className="reports-page">
      <div className="page-header">
        <h1>📊 Reports & Analytics</h1>
        <p>Generate financial, operational, and analytical reports</p>
      </div>

      <div className="reports-content">
        {/* Tabs */}
        <div className="reports-tabs">
          <button
            className={`tab-button ${activeTab === 'financial' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('financial');
              setReportType('revenue');
              setReportData(null);
            }}
          >
            Financial Reports
          </button>
          <button
            className={`tab-button ${activeTab === 'operational' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('operational');
              setReportType('jobs');
              setReportData(null);
            }}
          >
            Operational Reports
          </button>
          <button
            className={`tab-button ${activeTab === 'custom' ? 'active' : ''}`}
            onClick={() => setActiveTab('custom')}
          >
            Custom Reports
          </button>
        </div>

        {/* Standard Reports */}
        {activeTab !== 'custom' && (
          <div className="glass-card">
            <h2>Generate Report</h2>
            <div className="form-row">
              <div className="form-group">
                <label>Report Type</label>
                <select
                  className="glass-input"
                  aria-label="Report Type"
                  value={reportType}
                  onChange={(e) => {
                    setReportType(e.target.value);
                    setReportData(null);
                  }}
                >
                  {activeTab === 'financial' ? (
                    <optgroup label="Financial Reports">
                      <option value="revenue">Revenue Report</option>
                      <option value="expenses">Expense Report</option>
                      <option value="profit-loss">Profit &amp; Loss Report</option>
                      <option value="cash-flow">Cash Flow Report</option>
                      <option value="tax">Tax Report</option>
                    </optgroup>
                  ) : (
                    <>
                      <optgroup label="Operational Reports">
                        <option value="jobs">Job Completion Report</option>
                        <option value="materials">Material Usage Report</option>
                        <option value="schedule">Schedule Report</option>
                      </optgroup>
                      <optgroup label="Customer Reports">
                        <option value="customers">Customer Report</option>
                      </optgroup>
                    </>
                  )}
                </select>
              </div>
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
              <div className="form-group">
                <label>&nbsp;</label>
                <button
                  className="glass-button glass-button-primary"
                  onClick={generateReport}
                  disabled={loading}
                >
                  {loading ? 'Generating...' : 'Generate Report'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Report Display */}
        {activeTab !== 'custom' && (
          <>
            {loading && <LoadingState message="Generating report..." />}
            {error && <ErrorState message={error} onRetry={generateReport} />}
            {reportData && (
              <div className="glass-card">
                <div className="report-header">
                  <h2>
                    {reportType === 'revenue' && 'Revenue Report'}
                    {reportType === 'expenses' && 'Expense Report'}
                    {reportType === 'profit-loss' && 'Profit & Loss Report'}
                    {reportType === 'cash-flow' && 'Cash Flow Report'}
                    {reportType === 'tax' && 'Tax Report'}
                    {reportType === 'jobs' && 'Job Completion Report'}
                    {reportType === 'materials' && 'Material Usage Report'}
                    {reportType === 'schedule' && 'Schedule Report'}
                    {reportType === 'customers' && 'Customer Report'}
                  </h2>
                  <div className="report-actions">
                    <button
                      className="glass-button glass-button-secondary"
                      onClick={() => exportReport('json')}
                    >
                      Export JSON
                    </button>
                    <button
                      className="glass-button glass-button-secondary"
                      onClick={() => exportReport('csv')}
                    >
                      Export CSV
                    </button>
                  </div>
                </div>
                <div className="report-content">
                  <pre className="report-json">{JSON.stringify(reportData, null, 2)}</pre>
                </div>
              </div>
            )}
          </>
        )}

        {/* Custom Report Builder */}
        {activeTab === 'custom' && (
          <div className="glass-card">
            <div className="custom-reports-header">
              <div>
                <h2>Custom Report Builder</h2>
                <p>Create custom reports with flexible field selection, filters, aggregations, and groupings</p>
              </div>
              <button
                className="glass-button glass-button-primary"
                onClick={() => setShowCustomBuilder(true)}
              >
                + Create Custom Report
              </button>
            </div>

            {customReportData && (
              <div className="custom-report-result">
                <h3>Custom Report Results</h3>
                <div className="report-summary">
                  {customReportData.summary && (
                    <div className="summary-stats">
                      <div className="stat">
                        <span className="stat-label">Total Records:</span>
                        <span className="stat-value">{customReportData.summary.totalRecords}</span>
                      </div>
                      {customReportData.summary.aggregations && (
                        <div className="aggregations">
                          <h4>Aggregations:</h4>
                          {Object.entries(customReportData.summary.aggregations).map(([key, value]) => (
                            <div key={key} className="aggregation-item">
                              <span className="agg-label">{key}:</span>
                              <span className="agg-value">{typeof value === 'number' ? value.toLocaleString() : value}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="report-data">
                  <pre>{JSON.stringify(customReportData.data, null, 2)}</pre>
                </div>
                <div className="report-actions">
                  <button
                    className="glass-button glass-button-secondary"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(customReportData.data, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'custom-report.json';
                      a.click();
                    }}
                  >
                    Export JSON
                  </button>
                  <button
                    className="glass-button glass-button-secondary"
                    onClick={() => {
                      // Convert to CSV
                      if (customReportData.data.length === 0) return;
                      const headers = Object.keys(customReportData.data[0]);
                      const csv = [
                        headers.join(','),
                        ...customReportData.data.map(row => 
                          headers.map(header => {
                            const value = row[header];
                            return typeof value === 'string' && value.includes(',') 
                              ? `"${value}"` 
                              : value;
                          }).join(',')
                        )
                      ].join('\n');
                      const blob = new Blob([csv], { type: 'text/csv' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'custom-report.csv';
                      a.click();
                    }}
                  >
                    Export CSV
                  </button>
                </div>
              </div>
            )}

            {!customReportData && (
              <div className="empty-custom-reports">
                <p>No custom reports generated yet. Click "Create Custom Report" to get started.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <CustomReportBuilder
        visible={showCustomBuilder}
        onClose={() => setShowCustomBuilder(false)}
        onReportGenerated={(result) => {
          setCustomReportData(result);
          setShowCustomBuilder(false);
        }}
      />
    </div>
  );
}

export default ReportsPage;
