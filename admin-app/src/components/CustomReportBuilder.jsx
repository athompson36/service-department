/**
 * Custom Report Builder Component
 * UI for building custom reports with flexible field selection, filters, and aggregations
 */

import React, { useState, useEffect } from 'react';
import apiService from '../services/apiService';
import { notificationService } from '../services/notificationService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import Modal from './Modal';
import LoadingState from './LoadingState';
import ErrorState from './ErrorState';
import './CustomReportBuilder.css';

const log = logger.withContext('CustomReportBuilder');

function CustomReportBuilder({ visible, onClose, onReportGenerated }) {
  const [dataSources, setDataSources] = useState([]);
  const [fields, setFields] = useState([]);
  const [selectedDataSource, setSelectedDataSource] = useState('');
  const [selectedFields, setSelectedFields] = useState([]);
  const [filters, setFilters] = useState([]);
  const [groupings, setGroupings] = useState([]);
  const [aggregations, setAggregations] = useState([]);
  const [reportName, setReportName] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState(null);

  useEffect(() => {
    if (visible) {
      loadDataSources();
    }
  }, [visible]);

  useEffect(() => {
    if (selectedDataSource) {
      loadFields(selectedDataSource);
    }
  }, [selectedDataSource]);

  const loadDataSources = async () => {
    try {
      const sources = await apiService.getCustomReportDataSources();
      setDataSources(sources);
      if (sources.length > 0) {
        setSelectedDataSource(sources[0]);
      }
    } catch (error) {
      log.error('Error loading data sources', error);
      handleApiError(error, 'Loading data sources');
    }
  };

  const loadFields = async (dataSource) => {
    try {
      const fieldsData = await apiService.getCustomReportFields(dataSource);
      setFields(fieldsData);
    } catch (error) {
      log.error('Error loading fields', error);
      handleApiError(error, 'Loading fields');
    }
  };

  const handleFieldToggle = (fieldId) => {
    setSelectedFields(prev => {
      if (prev.includes(fieldId)) {
        return prev.filter(id => id !== fieldId);
      }
      return [...prev, fieldId];
    });
  };

  const addFilter = () => {
    setFilters([...filters, { field: '', operator: 'equals', value: '' }]);
  };

  const updateFilter = (index, updates) => {
    setFilters(filters.map((f, i) => i === index ? { ...f, ...updates } : f));
  };

  const removeFilter = (index) => {
    setFilters(filters.filter((_, i) => i !== index));
  };

  const addGrouping = () => {
    setGroupings([...groupings, { field: '', order: 'asc' }]);
  };

  const updateGrouping = (index, updates) => {
    setGroupings(groupings.map((g, i) => i === index ? { ...g, ...updates } : g));
  };

  const removeGrouping = (index) => {
    setGroupings(groupings.filter((_, i) => i !== index));
  };

  const addAggregation = () => {
    setAggregations([...aggregations, { field: '', function: 'sum', alias: '' }]);
  };

  const updateAggregation = (index, updates) => {
    setAggregations(aggregations.map((a, i) => i === index ? { ...a, ...updates } : a));
  };

  const removeAggregation = (index) => {
    setAggregations(aggregations.filter((_, i) => i !== index));
  };

  const validateReport = async () => {
    if (!reportName.trim()) {
      notificationService.showNotification('Report name is required', 'warning');
      return;
    }

    if (selectedFields.length === 0) {
      notificationService.showNotification('Please select at least one field', 'warning');
      return;
    }

    setValidating(true);
    setError(null);

    try {
      const reportDefinition = {
        name: reportName,
        description: reportDescription,
        dataSource: selectedDataSource,
        fields: selectedFields,
        filters: filters.filter(f => f.field && f.value),
        groupings: groupings.filter(g => g.field),
        aggregations: aggregations.filter(a => a.field),
      };

      const result = await apiService.validateCustomReport(reportDefinition);
      setValidationResult(result);

      if (result.valid) {
        notificationService.showNotification('Report definition is valid', 'success');
      } else {
        notificationService.showNotification(`Validation errors: ${result.errors.join(', ')}`, 'error');
      }
    } catch (error) {
      log.error('Error validating report', error);
      const handled = handleApiError(error, 'Validating report');
      setError(typeof handled === 'string' ? handled : (handled?.error || error?.message || 'Validation failed'));
    } finally {
      setValidating(false);
    }
  };

  const generateReport = async () => {
    if (!reportName.trim()) {
      notificationService.showNotification('Report name is required', 'warning');
      return;
    }

    if (selectedFields.length === 0) {
      notificationService.showNotification('Please select at least one field', 'warning');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const reportDefinition = {
        name: reportName,
        description: reportDescription,
        dataSource: selectedDataSource,
        fields: selectedFields,
        filters: filters.filter(f => f.field && f.value),
        groupings: groupings.filter(g => g.field),
        aggregations: aggregations.filter(a => a.field),
      };

      const result = await apiService.executeCustomReport(reportDefinition);
      
      if (onReportGenerated) {
        onReportGenerated(result);
      }

      notificationService.showNotification('Custom report generated successfully', 'success');
      onClose();
    } catch (error) {
      log.error('Error generating custom report', error);
      const handled = handleApiError(error, 'Generating custom report');
      setError(typeof handled === 'string' ? handled : (handled?.error || error?.message || 'Report generation failed'));
    } finally {
      setLoading(false);
    }
  };

  const availableOperators = [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'Greater Than' },
    { value: 'less_than', label: 'Less Than' },
    { value: 'contains', label: 'Contains' },
    { value: 'in', label: 'In (comma-separated)' },
    { value: 'between', label: 'Between' },
    { value: 'is_null', label: 'Is Null' },
    { value: 'is_not_null', label: 'Is Not Null' },
  ];

  const aggregationFunctions = [
    { value: 'sum', label: 'Sum' },
    { value: 'avg', label: 'Average' },
    { value: 'count', label: 'Count' },
    { value: 'min', label: 'Minimum' },
    { value: 'max', label: 'Maximum' },
  ];

  if (!visible) return null;

  return (
    <Modal
      isOpen={visible}
      onClose={onClose}
      title="Custom Report Builder"
      size="large"
    >
      <div className="custom-report-builder">
        {error && <ErrorState message={error} />}

        <div className="form-section">
          <h3>Report Information</h3>
          <div className="form-group">
            <label>Report Name *</label>
            <input
              type="text"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder="My Custom Report"
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Optional description"
              rows={2}
            />
          </div>
        </div>

        <div className="form-section">
          <h3>Data Source</h3>
          <div className="form-group">
            <label>Select Data Source *</label>
            <select
              value={selectedDataSource}
              onChange={(e) => setSelectedDataSource(e.target.value)}
            >
              {dataSources.map(source => (
                <option key={source} value={source}>{source}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-section">
          <h3>Fields</h3>
          <div className="fields-list">
            {fields.map(field => (
              <label key={field.id} className="field-checkbox">
                <input
                  type="checkbox"
                  checked={selectedFields.includes(field.id)}
                  onChange={() => handleFieldToggle(field.id)}
                />
                <span className="field-name">{field.name}</span>
                <span className="field-type">{field.type}</span>
                {field.aggregatable && <span className="field-badge">Aggregatable</span>}
                {field.groupable && <span className="field-badge">Groupable</span>}
                {field.filterable && <span className="field-badge">Filterable</span>}
              </label>
            ))}
          </div>
        </div>

        <div className="form-section">
          <h3>Filters</h3>
          {filters.map((filter, index) => (
            <div key={index} className="filter-row">
              <select
                value={filter.field}
                onChange={(e) => updateFilter(index, { field: e.target.value })}
              >
                <option value="">Select Field</option>
                {fields.filter(f => f.filterable).map(field => (
                  <option key={field.id} value={field.id}>{field.name}</option>
                ))}
              </select>
              <select
                value={filter.operator}
                onChange={(e) => updateFilter(index, { operator: e.target.value })}
              >
                {availableOperators.map(op => (
                  <option key={op.value} value={op.value}>{op.label}</option>
                ))}
              </select>
              <input
                type="text"
                value={filter.value}
                onChange={(e) => updateFilter(index, { value: e.target.value })}
                placeholder="Value"
                disabled={filter.operator === 'is_null' || filter.operator === 'is_not_null'}
              />
              <button onClick={() => removeFilter(index)}>Remove</button>
            </div>
          ))}
          <button onClick={addFilter} className="add-button">+ Add Filter</button>
        </div>

        <div className="form-section">
          <h3>Groupings</h3>
          {groupings.map((grouping, index) => (
            <div key={index} className="grouping-row">
              <select
                value={grouping.field}
                onChange={(e) => updateGrouping(index, { field: e.target.value })}
              >
                <option value="">Select Field</option>
                {fields.filter(f => f.groupable).map(field => (
                  <option key={field.id} value={field.id}>{field.name}</option>
                ))}
              </select>
              <select
                value={grouping.order}
                onChange={(e) => updateGrouping(index, { order: e.target.value })}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
              <button onClick={() => removeGrouping(index)}>Remove</button>
            </div>
          ))}
          <button onClick={addGrouping} className="add-button">+ Add Grouping</button>
        </div>

        <div className="form-section">
          <h3>Aggregations</h3>
          {aggregations.map((aggregation, index) => (
            <div key={index} className="aggregation-row">
              <select
                value={aggregation.field}
                onChange={(e) => updateAggregation(index, { field: e.target.value })}
              >
                <option value="">Select Field</option>
                {fields.filter(f => f.aggregatable).map(field => (
                  <option key={field.id} value={field.id}>{field.name}</option>
                ))}
              </select>
              <select
                value={aggregation.function}
                onChange={(e) => updateAggregation(index, { function: e.target.value })}
              >
                {aggregationFunctions.map(func => (
                  <option key={func.value} value={func.value}>{func.label}</option>
                ))}
              </select>
              <input
                type="text"
                value={aggregation.alias}
                onChange={(e) => updateAggregation(index, { alias: e.target.value })}
                placeholder="Alias (optional)"
              />
              <button onClick={() => removeAggregation(index)}>Remove</button>
            </div>
          ))}
          <button onClick={addAggregation} className="add-button">+ Add Aggregation</button>
        </div>

        {validationResult && !validationResult.valid && (
          <div className="validation-errors">
            <h4>Validation Errors:</h4>
            <ul>
              {validationResult.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="form-actions">
          <button onClick={validateReport} disabled={validating} className="secondary-button">
            {validating ? 'Validating...' : 'Validate'}
          </button>
          <button onClick={generateReport} disabled={loading} className="primary-button">
            {loading ? 'Generating...' : 'Generate Report'}
          </button>
          <button onClick={onClose} className="secondary-button">Cancel</button>
        </div>
      </div>
    </Modal>
  );
}

export default CustomReportBuilder;

