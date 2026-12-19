/**
 * Dashboard Page
 * Fully editable and configurable dashboard with AI integration
 * 
 * @component
 * @param {string} apiKey - API key for backend authentication
 * @returns {React.ReactElement} Dashboard page component
 * 
 * Features:
 * - Editable widget layout with drag-and-drop
 * - AI-powered widget suggestions
 * - Real-time data updates
 * - Multiple chart types (line, bar, pie)
 * - Customizable timeframes
 */

import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import EditableWidget from '../components/EditableWidget';
import WidgetBuilder from '../components/WidgetBuilder';
import ChartWidget from '../components/ChartWidget';
import apiService from '../services/apiService';
import { dashboardService, widgetTypes, dataSources } from '../services/dashboardService';
import { aiLayoutService } from '../services/aiLayoutService';
import { handleApiError } from '../services/errorHandler';
import logger from '../services/logger';
import { realtimeService } from '../services/realtimeService';
import analyticsService from '../services/analyticsService';
import './DashboardPage.css';

const COLORS = ['#007AFF', '#34C759', '#FF9500', '#FF3B30', '#AF52DE', '#FF2D55'];

function DashboardPage({ apiKey }) {
  const log = logger.withContext('DashboardPage');
  const [config, setConfig] = useState(null);
  const [widgets, setWidgets] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [showWidgetBuilder, setShowWidgetBuilder] = useState(false);
  const [editingWidget, setEditingWidget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dataCache, setDataCache] = useState({});
  const [selectedTimeframe, setSelectedTimeframe] = useState('24h');
  const [aiSuggesting, setAiSuggesting] = useState(false);
  const [keyMetrics, setKeyMetrics] = useState(null);
  const [trends, setTrends] = useState({});

  const loadDashboardData = useCallback(async () => {
    try {
      const [healthData, metricsData, jobsData, customersData, agentsData, costSavingsData, analyticsData] = await Promise.all([
        apiService.getSystemHealth().catch(() => null),
        apiService.getHealthMetrics().catch(() => null),
        apiService.getJobs().catch(() => []),
        apiService.getCustomers().catch(() => []),
        apiService.getAIAgents().catch(() => []),
        apiService.getCostSavingsSummary().catch(() => null),
        analyticsService.getAnalyticsDashboard(selectedTimeframe === '24h' ? '7d' : selectedTimeframe).catch(() => null),
      ]);

      setDataCache({
        [dataSources.SYSTEM_HEALTH]: healthData,
        [dataSources.METRICS]: metricsData,
        [dataSources.JOBS]: jobsData || [],
        [dataSources.CUSTOMERS]: customersData || [],
        [dataSources.AI_AGENTS]: agentsData || [],
        cost_savings: costSavingsData,
      });

      // Set analytics data
      if (analyticsData) {
        setKeyMetrics(analyticsData.keyMetrics);
        setTrends(analyticsData.trends);
      }
    } catch (error) {
      handleApiError(error, 'Loading dashboard data');
    }
  }, [selectedTimeframe]);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const dashboardConfig = await dashboardService.getConfig();
      setConfig(dashboardConfig);
      setWidgets(dashboardConfig.widgets || []);
      await loadDashboardData();
    } catch (error) {
      handleApiError(error, 'Loading dashboard');
    } finally {
      setLoading(false);
    }
  }, [loadDashboardData]);

  useEffect(() => {
    apiService.setApiKey(apiKey);
    loadDashboard();
  }, [apiKey, loadDashboard]);

  useEffect(() => {
    // Use realtime service for polling
    const cleanup = realtimeService.startPolling(
      'dashboard',
      loadDashboardData,
      {
        interval: 30000,
        immediate: false, // Already loaded in loadDashboard
        onUpdate: () => {
          // Data is already set in loadDashboardData
        },
        onError: (error) => {
          handleApiError(error, 'Updating dashboard data');
        },
      }
    );
    return cleanup;
  }, [loadDashboardData]);

  const getWidgetValue = (widget) => {
    const data = dataCache[widget.dataSource];
    if (!data) return 'N/A';

    // Navigate JSON path
    const pathParts = widget.dataPath.split('.');
    let value = data;
    for (const part of pathParts) {
      if (value && typeof value === 'object') {
        value = value[part];
      } else {
        return 'N/A';
      }
    }

    // Format value based on type
    if (widget.type === widgetTypes.METRIC) {
      if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
      }
      if (typeof value === 'number') {
        if (widget.dataPath.includes('totalMonthly') || widget.dataPath.includes('totalYearly') || widget.dataPath.includes('amount')) {
          return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        if (widget.dataPath.includes('percentage') || widget.dataPath.includes('rate')) {
          return `${value.toFixed(1)}%`;
        }
        if (widget.dataPath.includes('time') || widget.dataPath.includes('responseTime')) {
          return `${value.toFixed(0)}ms`;
        }
        if (widget.dataPath.includes('uptime')) {
          return `${(value / 3600000).toFixed(1)}h`;
        }
        if (value > 1000) {
          return value.toLocaleString();
        }
        return value.toString();
      }
      if (typeof value === 'string') {
        return value.charAt(0).toUpperCase() + value.slice(1);
      }
    }

    return value?.toString() || 'N/A';
  };

  const getWidgetSubtitle = (widget) => {
    if (widget.subtitle) return widget.subtitle;
    
    const data = dataCache[widget.dataSource];
    if (!data) return '';

    // Generate smart subtitle based on data
    if (widget.dataPath.includes('status')) {
      return 'Current status';
    }
    if (widget.dataPath.includes('total')) {
      return 'Total count';
    }
    return '';
  };

  const handleSaveWidget = (widgetData) => {
    const existingIndex = widgets.findIndex(w => w.id === widgetData.id);
    let newWidgets;
    
    if (existingIndex >= 0) {
      newWidgets = [...widgets];
      newWidgets[existingIndex] = widgetData;
    } else {
      // New widget - find next available position
      const maxY = Math.max(...widgets.map(w => w.position.y), -1);
      newWidgets = [...widgets, {
        ...widgetData,
        position: { x: 0, y: maxY + 1 },
      }];
    }

    setWidgets(newWidgets);
    saveConfig({ ...config, widgets: newWidgets });
    setShowWidgetBuilder(false);
    setEditingWidget(null);
  };

  const handleDeleteWidget = (widgetId) => {
    if (confirm('Are you sure you want to delete this widget?')) {
      const newWidgets = widgets.filter(w => w.id !== widgetId);
      setWidgets(newWidgets);
      saveConfig({ ...config, widgets: newWidgets });
    }
  };

  const handleMoveWidget = (widgetId, newPosition) => {
    const newWidgets = widgets.map(w =>
      w.id === widgetId ? { ...w, position: newPosition } : w
    );
    setWidgets(newWidgets);
    saveConfig({ ...config, widgets: newWidgets });
  };

  const handleResizeWidget = (widgetId, newSize) => {
    const newWidgets = widgets.map(w =>
      w.id === widgetId ? { ...w, size: newSize } : w
    );
    setWidgets(newWidgets);
    saveConfig({ ...config, widgets: newWidgets });
  };

  const handleEditWidget = (widget) => {
    setEditingWidget(widget);
    setShowWidgetBuilder(true);
  };

  const handleAICreateWidget = async (description) => {
    try {
      const aiWidget = await aiLayoutService.createWidgetFromDescription(description);
      if (aiWidget) {
        // Ensure required fields
        return {
          ...aiWidget,
          id: aiWidget.id || `widget-${Date.now()}`,
          size: aiWidget.size || { width: 1, height: 1 },
          position: aiWidget.position || { x: 0, y: 0 },
          visible: aiWidget.visible !== false,
        };
      }
    } catch (error) {
      handleApiError(error, 'Creating widget with AI');
    }
    return null;
  };

  const handleAISuggestLayout = async () => {
    setAiSuggesting(true);
    try {
      const suggested = await aiLayoutService.suggestLayout({
        currentWidgets: widgets.length,
        timeframe: selectedTimeframe,
      });
      if (suggested && Array.isArray(suggested)) {
        setWidgets(suggested);
        saveConfig({ ...config, widgets: suggested });
        alert('AI layout suggestion applied!');
      } else {
        alert('AI could not generate a layout suggestion. Please try again.');
      }
    } catch (error) {
      handleApiError(error, 'Getting AI layout suggestion');
      alert('Failed to get AI layout suggestion');
    } finally {
      setAiSuggesting(false);
    }
  };

  const handleAIOptimizeLayout = async () => {
    setAiSuggesting(true);
    try {
      const optimized = await aiLayoutService.optimizeLayout(widgets);
      if (optimized && Array.isArray(optimized)) {
        setWidgets(optimized);
        saveConfig({ ...config, widgets: optimized });
        alert('Layout optimized by AI!');
      } else {
        alert('AI could not optimize the layout. Please try again.');
      }
    } catch (error) {
      handleApiError(error, 'Optimizing layout with AI');
      alert('Failed to optimize layout');
    } finally {
      setAiSuggesting(false);
    }
  };

  const saveConfig = async (newConfig) => {
    try {
      await dashboardService.saveConfig(newConfig);
      setConfig(newConfig);
    } catch (error) {
      handleApiError(error, 'Saving dashboard config');
      alert('Failed to save dashboard configuration');
    }
  };

  const handleReset = async () => {
    if (confirm('Are you sure you want to reset to the default layout? This will remove all customizations.')) {
      const defaultConfig = await dashboardService.resetConfig();
      setConfig(defaultConfig);
      setWidgets(defaultConfig.widgets);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading dashboard...</div>;
  }

  // Sort widgets by position for grid layout
  const visibleWidgets = widgets
    .filter(w => w.visible)
    .sort((a, b) => {
      if (a.position.y !== b.position.y) return a.position.y - b.position.y;
      return a.position.x - b.position.x;
    })
    .map((widget, index) => {
      // Ensure all widgets have valid positions
      if (widget.position.x === undefined || widget.position.y === undefined) {
        return {
          ...widget,
          position: {
            x: index % (config?.layout?.columns || 4),
            y: Math.floor(index / (config?.layout?.columns || 4)),
          },
        };
      }
      return widget;
    });

  return (
    <div className="dashboard-page" data-testid="dashboard">
      <div className="page-header">
        <h1>Dashboard</h1>
        <div className="header-actions">
          {editMode && (
            <>
              <button
                className="ai-button"
                onClick={handleAISuggestLayout}
                disabled={aiSuggesting}
                title="Get AI layout suggestion"
              >
                {aiSuggesting ? '🤖 Thinking...' : '🤖 AI Suggest Layout'}
              </button>
              <button
                className="ai-button"
                onClick={handleAIOptimizeLayout}
                disabled={aiSuggesting}
                title="Optimize layout with AI"
              >
                {aiSuggesting ? '🤖 Optimizing...' : '🤖 AI Optimize'}
              </button>
              <button className="reset-button" onClick={handleReset}>
                Reset
              </button>
            </>
          )}
          <div className="timeframe-selector">
            <button
              className={selectedTimeframe === '24h' ? 'active' : ''}
              onClick={() => setSelectedTimeframe('24h')}
            >
              24h
            </button>
            <button
              className={selectedTimeframe === '7d' ? 'active' : ''}
              onClick={() => setSelectedTimeframe('7d')}
            >
              7d
            </button>
            <button
              className={selectedTimeframe === '30d' ? 'active' : ''}
              onClick={() => setSelectedTimeframe('30d')}
            >
              30d
            </button>
          </div>
          <button
            className={`edit-mode-button ${editMode ? 'active' : ''}`}
            onClick={() => setEditMode(!editMode)}
          >
            {editMode ? 'Done' : 'Edit'}
          </button>
        </div>
      </div>

      {editMode && (
        <div className="edit-mode-bar">
          <button
            className="add-widget-button"
            onClick={() => {
              setEditingWidget(null);
              setShowWidgetBuilder(true);
            }}
          >
            + Add Widget
          </button>
          <span className="edit-hint">Drag widgets to reorder • Click to edit • Use AI to create widgets</span>
        </div>
      )}

      {/* Key Metrics Section */}
      {keyMetrics && (
        <div className="key-metrics-section">
          <h2>Key Metrics</h2>
          <div className="metrics-grid">
            <div className="metric-card revenue">
              <div className="metric-label">Total Revenue</div>
              <div className="metric-value">${keyMetrics.revenue.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              {trends.revenue && (
                <div className={`metric-change ${trends.revenue.growthRate >= 0 ? 'positive' : 'negative'}`}>
                  {trends.revenue.growthRate >= 0 ? '↑' : '↓'} {Math.abs(trends.revenue.growthRate).toFixed(1)}%
                </div>
              )}
            </div>
            <div className="metric-card expenses">
              <div className="metric-label">Total Expenses</div>
              <div className="metric-value">${keyMetrics.expenses.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              {trends.expenses && (
                <div className={`metric-change ${trends.expenses.growthRate <= 0 ? 'positive' : 'negative'}`}>
                  {trends.expenses.growthRate <= 0 ? '↓' : '↑'} {Math.abs(trends.expenses.growthRate).toFixed(1)}%
                </div>
              )}
            </div>
            <div className="metric-card profit">
              <div className="metric-label">Net Profit</div>
              <div className="metric-value">${keyMetrics.profit.net.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div className="metric-subvalue">Margin: {keyMetrics.profit.margin.toFixed(1)}%</div>
            </div>
            <div className="metric-card jobs">
              <div className="metric-label">Jobs</div>
              <div className="metric-value">{keyMetrics.jobs.total}</div>
              <div className="metric-subvalue">Completed: {keyMetrics.jobs.completed} ({keyMetrics.jobs.completionRate.toFixed(1)}%)</div>
            </div>
            <div className="metric-card customers">
              <div className="metric-label">Customers</div>
              <div className="metric-value">{keyMetrics.customers.total}</div>
              <div className="metric-subvalue">Active: {keyMetrics.customers.active}</div>
            </div>
            <div className="metric-card invoices">
              <div className="metric-label">Invoices</div>
              <div className="metric-value">{keyMetrics.invoices.total}</div>
              <div className="metric-subvalue">Paid: {keyMetrics.invoices.paid} ({keyMetrics.invoices.paymentRate.toFixed(1)}%)</div>
            </div>
          </div>
        </div>
      )}

      {/* Trend Analysis Section */}
      {trends.revenue && trends.revenue.trends && trends.revenue.trends.length > 0 && (
        <div className="trends-section">
          <h2>Trend Analysis</h2>
          <div className="trends-grid">
            <div className="trend-card">
              <h3>Revenue Trend</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={trends.revenue.trends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                  <Legend />
                  <Line type="monotone" dataKey="value" stroke="#007AFF" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {trends.expenses && trends.expenses.trends && (
              <div className="trend-card">
                <h3>Expenses Trend</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={trends.expenses.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis />
                    <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                    <Legend />
                    <Line type="monotone" dataKey="value" stroke="#FF3B30" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            {trends.jobs && trends.jobs.trends && (
              <div className="trend-card">
                <h3>Jobs Trend</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={trends.jobs.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="value" fill="#34C759" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {trends.customers && trends.customers.trends && (
              <div className="trend-card">
                <h3>Customers Trend</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={trends.customers.trends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="value" fill="#AF52DE" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className="widgets-grid editable"
        style={{
          gridTemplateColumns: `repeat(${config?.layout?.columns || 4}, 1fr)`,
          gap: `${config?.layout?.gap || 20}px`,
        }}
      >
        {visibleWidgets.map((widget) => {
          const value = getWidgetValue(widget);
          const subtitle = getWidgetSubtitle(widget);


          // Render chart widgets
          if (widget.type === widgetTypes.CHART_PIE || widget.type === widgetTypes.CHART_BAR || widget.type === widgetTypes.CHART_LINE) {
            const chartData = dataCache[widget.dataSource];
            let chartDataArray = [];
            
            // Extract data based on dataPath
            if (chartData && widget.dataPath) {
              try {
                const pathParts = widget.dataPath.split('.');
                let value = chartData;
                for (const part of pathParts) {
                  if (value && typeof value === 'object' && !Array.isArray(value)) {
                    value = value[part];
                  } else {
                    value = null;
                    break;
                  }
                }
                
                if (value && typeof value === 'object') {
                  if (Array.isArray(value)) {
                    // Array data - use directly
                    chartDataArray = value.slice(0, 10).map((e, index) => ({
                      name: e.path ? `${e.path.substring(0, 20)}...` : (e.name || `Item ${index + 1}`),
                      value: e.responseTime || e.time || e.value || 0,
                      color: COLORS[index % COLORS.length],
                    }));
                  } else {
                    // Object data - convert to array
                    chartDataArray = Object.entries(value).map(([name, val], index) => ({
                      name: name.charAt(0).toUpperCase() + name.slice(1),
                      value: typeof val === 'number' ? val : 0,
                      color: COLORS[index % COLORS.length],
                    }));
                  }
                }
              } catch (error) {
                log.error('Error extracting chart data', error);
              }
            }

            return (
              <EditableWidget
                key={widget.id}
                widget={widget}
                isEditMode={editMode}
                onEdit={handleEditWidget}
                onDelete={handleDeleteWidget}
                onMove={handleMoveWidget}
                onResize={handleResizeWidget}
              >
                <div style={{ height: '200px', width: '100%', minHeight: '200px' }}>
                  <ChartWidget
                    type={widget.type}
                    data={chartDataArray}
                    color={widget.color}
                  />
                </div>
              </EditableWidget>
            );
          }

          // Default metric widget
          return (
            <EditableWidget
              key={widget.id}
              widget={widget}
              isEditMode={editMode}
              onEdit={handleEditWidget}
              onDelete={handleDeleteWidget}
              onMove={handleMoveWidget}
              onResize={handleResizeWidget}
            >
              <div className="widget-value" style={{ color: widget.color }}>
                {value}
              </div>
              {subtitle && <div className="widget-subtitle">{subtitle}</div>}
            </EditableWidget>
          );
        })}
      </div>

      <WidgetBuilder
        visible={showWidgetBuilder}
        widget={editingWidget}
        onSave={handleSaveWidget}
        onClose={() => {
          setShowWidgetBuilder(false);
          setEditingWidget(null);
        }}
        onAICreate={handleAICreateWidget}
      />
    </div>
  );
}

export default DashboardPage;
