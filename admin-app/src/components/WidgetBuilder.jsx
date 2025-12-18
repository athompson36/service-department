/**
 * Widget Builder Component
 * Modal for creating and editing widgets
 */

import React, { useState } from 'react';
import { widgetTypes, dataSources } from '../services/dashboardService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import './WidgetBuilder.css';

const log = logger.withContext('WidgetBuilder');

function WidgetBuilder({ visible, widget, onSave, onClose, onAICreate }) {
  const [formData, setFormData] = useState({
    title: widget?.title || '',
    icon: widget?.icon || '📊',
    color: widget?.color || '#007AFF',
    type: widget?.type || widgetTypes.METRIC,
    dataSource: widget?.dataSource || dataSources.METRICS,
    dataPath: widget?.dataPath || '',
    size: widget?.size || { width: 1, height: 1 },
    visible: widget?.visible !== false,
  });

  const [aiDescription, setAiDescription] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  React.useEffect(() => {
    if (widget) {
      setFormData({
        title: widget.title,
        icon: widget.icon,
        color: widget.color,
        type: widget.type,
        dataSource: widget.dataSource,
        dataPath: widget.dataPath,
        size: widget.size,
        visible: widget.visible !== false,
      });
    }
  }, [widget]);

  const handleSave = () => {
    if (!formData.title.trim()) {
      alert('Title is required');
      return;
    }
    onSave({
      ...formData,
      id: widget?.id || `widget-${Date.now()}`,
    });
  };

  const handleAICreate = async () => {
    if (!aiDescription.trim()) {
      alert('Please describe the widget you want to create');
      return;
    }
    setAiLoading(true);
    try {
      const aiWidget = await onAICreate(aiDescription);
      if (aiWidget) {
        setFormData(aiWidget);
        setAiDescription('');
      }
    } catch (error) {
      log.error('Error creating widget with AI', error);
      handleApiError(error, 'Creating widget with AI');
    } finally {
      setAiLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="widget-builder-overlay" onClick={onClose}>
      <div className="widget-builder-modal" onClick={(e) => e.stopPropagation()}>
        <div className="widget-builder-header">
          <h2>{widget ? 'Edit Widget' : 'Create Widget'}</h2>
          <button className="close-button" onClick={onClose}>✕</button>
        </div>

        <div className="widget-builder-content">
          {/* AI Assistant Tab */}
          <div className="ai-assistant-section">
            <h3>Create Widget with AI</h3>
            <p className="ai-hint">Describe the widget you want to create, and AI will generate it for you.</p>
            <textarea
              className="ai-description-input"
              placeholder="e.g., 'Show me a chart of error rates over time' or 'Create a metric widget for total active jobs'"
              value={aiDescription}
              onChange={(e) => setAiDescription(e.target.value)}
              rows={4}
            />
            <button
              className="ai-create-button"
              onClick={handleAICreate}
              disabled={aiLoading || !aiDescription.trim()}
            >
              {aiLoading ? 'Creating...' : '🤖 Create with AI'}
            </button>
          </div>

          {/* Manual Form */}
          <div className="widget-form">
            <div className="form-group">
              <label>Title</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Widget title"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Icon (emoji)</label>
                <input
                  type="text"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                  placeholder="📊"
                  maxLength={2}
                />
              </div>
              <div className="form-group">
                <label>Color</label>
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Widget Type</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <option value={widgetTypes.METRIC}>Metric</option>
                <option value={widgetTypes.CHART_LINE}>Line Chart</option>
                <option value={widgetTypes.CHART_BAR}>Bar Chart</option>
                <option value={widgetTypes.CHART_PIE}>Pie Chart</option>
                <option value={widgetTypes.TABLE}>Table</option>
                <option value={widgetTypes.CUSTOM}>Custom</option>
              </select>
            </div>

            <div className="form-group">
              <label>Data Source</label>
              <select
                value={formData.dataSource}
                onChange={(e) => setFormData({ ...formData, dataSource: e.target.value })}
              >
                <option value={dataSources.SYSTEM_HEALTH}>System Health</option>
                <option value={dataSources.METRICS}>Metrics</option>
                <option value={dataSources.JOBS}>Jobs</option>
                <option value={dataSources.CUSTOMERS}>Customers</option>
                <option value={dataSources.EMPLOYEES}>Employees</option>
                <option value={dataSources.AI_AGENTS}>AI Agents</option>
                <option value={dataSources.ENDPOINTS}>Endpoints</option>
                <option value={dataSources.CUSTOM}>Custom</option>
              </select>
            </div>

            <div className="form-group">
              <label>Data Path (JSON path to value)</label>
              <input
                type="text"
                value={formData.dataPath}
                onChange={(e) => setFormData({ ...formData, dataPath: e.target.value })}
                placeholder="e.g., overview.totalRequests"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Width (columns)</label>
                <input
                  type="number"
                  min="1"
                  max="4"
                  value={formData.size.width}
                  onChange={(e) => setFormData({
                    ...formData,
                    size: { ...formData.size, width: parseInt(e.target.value) || 1 },
                  })}
                />
              </div>
              <div className="form-group">
                <label>Height (rows)</label>
                <input
                  type="number"
                  min="1"
                  max="4"
                  value={formData.size.height}
                  onChange={(e) => setFormData({
                    ...formData,
                    size: { ...formData.size, height: parseInt(e.target.value) || 1 },
                  })}
                />
              </div>
            </div>

            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={formData.visible}
                  onChange={(e) => setFormData({ ...formData, visible: e.target.checked })}
                />
                Visible
              </label>
            </div>
          </div>
        </div>

        <div className="widget-builder-footer">
          <button className="cancel-button" onClick={onClose}>Cancel</button>
          <button className="save-button" onClick={handleSave}>Save Widget</button>
        </div>
      </div>
    </div>
  );
}

export default WidgetBuilder;

