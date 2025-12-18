/**
 * Compliance Scanner Page
 * AI-powered compliance document scanning and tracking
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './CompliancePage.css';

const log = logger.withContext('CompliancePage');

function CompliancePage({ apiKey }) {
  const [loading, setLoading] = useState(false);
  const [complianceStatus, setComplianceStatus] = useState(null);
  const [missingRequirements, setMissingRequirements] = useState([]);
  const [documentText, setDocumentText] = useState('');
  const [scanResult, setScanResult] = useState(null);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
      loadComplianceStatus();
      loadMissingRequirements();
    }
  }, [apiKey]);

  const loadComplianceStatus = async () => {
    try {
      setLoading(true);
      const data = await apiService.getComplianceStatus();
      setComplianceStatus(data);
    } catch (error) {
      log.error('Error loading compliance status', error);
      handleApiError(error, 'Loading compliance status');
    } finally {
      setLoading(false);
    }
  };

  const loadMissingRequirements = async () => {
    try {
      const data = await apiService.getMissingComplianceRequirements('electrical contractor', 'CA');
      setMissingRequirements(data.missingRequirements || []);
    } catch (error) {
      log.error('Error loading missing requirements', error);
      handleApiError(error, 'Loading missing requirements');
    }
  };

  const scanDocument = async () => {
    if (!documentText.trim()) {
      alert('Please enter document text to scan');
      return;
    }

    try {
      setLoading(true);
      const data = await apiService.scanComplianceDocument(documentText);
      setScanResult(data);
    } catch (error) {
      log.error('Error scanning document', error);
      handleApiError(error, 'Scanning compliance document');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="compliance-page">
      <div className="page-header">
        <h1 className="text-heading-large">📋 Compliance Scanner</h1>
        <p className="text-secondary">AI-powered compliance document scanning and tracking</p>
      </div>

      <div className="compliance-content">
        {/* Compliance Status */}
        {complianceStatus && (
          <div className="glass-card">
            <h2 className="text-heading">Compliance Status</h2>
            <div className="status-grid">
              <div className="status-metric compliant">
                <div className="status-value">{complianceStatus.compliant || 0}</div>
                <div className="status-label">Compliant</div>
              </div>
              <div className="status-metric expiring">
                <div className="status-value">{complianceStatus.expiringSoon || 0}</div>
                <div className="status-label">Expiring Soon</div>
              </div>
              <div className="status-metric expired">
                <div className="status-value">{complianceStatus.expired || 0}</div>
                <div className="status-label">Expired</div>
              </div>
              <div className="status-metric non-compliant">
                <div className="status-value">{complianceStatus.nonCompliant || 0}</div>
                <div className="status-label">Non-Compliant</div>
              </div>
            </div>
            {complianceStatus.recommendations && complianceStatus.recommendations.length > 0 && (
              <div className="recommendations">
                <h3>Recommendations</h3>
                <ul>
                  {complianceStatus.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Document Scanner */}
        <div className="glass-card">
          <h2 className="text-heading">Scan Compliance Document</h2>
          <div className="form-group">
            <label>Document Text</label>
            <textarea
              className="glass-input"
              rows={10}
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              placeholder="Paste document text here or upload an image..."
            />
          </div>
          <button
            className="glass-button glass-button-primary"
            onClick={scanDocument}
            disabled={loading || !documentText.trim()}
          >
            {loading ? 'Scanning...' : 'Scan Document'}
          </button>
        </div>

        {/* Scan Result */}
        {scanResult && (
          <div className="glass-card">
            <h2 className="text-heading">Scan Results</h2>
            <div className="scan-result">
              <div className="result-item">
                <label>Document Type:</label>
                <span>{scanResult.documentType}</span>
              </div>
              <div className="result-item">
                <label>Entity Name:</label>
                <span>{scanResult.entityName}</span>
              </div>
              <div className="result-item">
                <label>Identifier:</label>
                <span>{scanResult.identifier}</span>
              </div>
              {scanResult.expirationDate && (
                <div className="result-item">
                  <label>Expiration Date:</label>
                  <span>{new Date(scanResult.expirationDate).toLocaleDateString()}</span>
                </div>
              )}
              <div className="result-item">
                <label>Status:</label>
                <span className={`status-badge ${scanResult.status}`}>{scanResult.status}</span>
              </div>
              {scanResult.requirements && scanResult.requirements.length > 0 && (
                <div className="result-item">
                  <label>Requirements:</label>
                  <ul>
                    {scanResult.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Missing Requirements */}
        {missingRequirements.length > 0 && (
          <div className="glass-card">
            <h2 className="text-heading">Missing Compliance Requirements</h2>
            <ul className="missing-list">
              {missingRequirements.map((req, idx) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default CompliancePage;









