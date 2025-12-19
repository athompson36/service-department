/**
 * Widget Templates Service
 * Provides pre-configured widget templates for common use cases
 */

import { widgetTypes, dataSources } from './dashboardService';

/**
 * Widget template definitions
 */
export const widgetTemplates = [
  // Financial Widgets
  {
    id: 'revenue-metric',
    name: 'Revenue Metric',
    description: 'Display total revenue for selected timeframe',
    category: 'Financial',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Total Revenue',
      icon: '💰',
      color: '#34C759',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.revenue.total',
      size: { width: 1, height: 1 },
      format: 'currency',
    },
  },
  {
    id: 'expenses-metric',
    name: 'Expenses Metric',
    description: 'Display total expenses',
    category: 'Financial',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Total Expenses',
      icon: '💸',
      color: '#FF3B30',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.expenses.total',
      size: { width: 1, height: 1 },
      format: 'currency',
    },
  },
  {
    id: 'profit-metric',
    name: 'Profit Metric',
    description: 'Display net profit',
    category: 'Financial',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Net Profit',
      icon: '📈',
      color: '#007AFF',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.profit.net',
      size: { width: 1, height: 1 },
      format: 'currency',
    },
  },
  {
    id: 'revenue-trend',
    name: 'Revenue Trend Chart',
    description: 'Line chart showing revenue over time',
    category: 'Financial',
    widget: {
      type: widgetTypes.CHART_LINE,
      title: 'Revenue Trend',
      icon: '📊',
      color: '#34C759',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.trends.revenue',
      size: { width: 2, height: 2 },
    },
  },
  
  // Operational Widgets
  {
    id: 'active-jobs',
    name: 'Active Jobs',
    description: 'Display count of active jobs',
    category: 'Operations',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Active Jobs',
      icon: '🔧',
      color: '#FF9500',
      dataSource: dataSources.JOBS,
      dataPath: 'active',
      size: { width: 1, height: 1 },
      format: 'number',
    },
  },
  {
    id: 'jobs-by-status',
    name: 'Jobs by Status',
    description: 'Pie chart showing job status distribution',
    category: 'Operations',
    widget: {
      type: widgetTypes.CHART_PIE,
      title: 'Jobs by Status',
      icon: '📊',
      color: '#007AFF',
      dataSource: dataSources.JOBS,
      dataPath: 'byStatus',
      size: { width: 2, height: 2 },
    },
  },
  {
    id: 'completion-rate',
    name: 'Job Completion Rate',
    description: 'Display job completion percentage',
    category: 'Operations',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Completion Rate',
      icon: '✅',
      color: '#34C759',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.jobs.completionRate',
      size: { width: 1, height: 1 },
      format: 'percentage',
    },
  },
  
  // Customer Widgets
  {
    id: 'total-customers',
    name: 'Total Customers',
    description: 'Display total customer count',
    category: 'Customers',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Total Customers',
      icon: '👥',
      color: '#007AFF',
      dataSource: dataSources.CUSTOMERS,
      dataPath: 'total',
      size: { width: 1, height: 1 },
      format: 'number',
    },
  },
  {
    id: 'new-customers',
    name: 'New Customers',
    description: 'Display new customers this month',
    category: 'Customers',
    widget: {
      type: widgetTypes.METRIC,
      title: 'New Customers',
      icon: '🆕',
      color: '#34C759',
      dataSource: dataSources.CUSTOMERS,
      dataPath: 'new',
      size: { width: 1, height: 1 },
      format: 'number',
    },
  },
  {
    id: 'top-customers',
    name: 'Top Customers',
    description: 'Table showing top customers by revenue',
    category: 'Customers',
    widget: {
      type: widgetTypes.TABLE,
      title: 'Top Customers',
      icon: '⭐',
      color: '#FF9500',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.customers.top',
      size: { width: 2, height: 3 },
      columns: ['name', 'revenue', 'jobs'],
    },
  },
  
  // Invoice Widgets
  {
    id: 'unpaid-invoices',
    name: 'Unpaid Invoices',
    description: 'Display count and total of unpaid invoices',
    category: 'Financial',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Unpaid Invoices',
      icon: '📄',
      color: '#FF3B30',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.invoices.unpaid',
      size: { width: 1, height: 1 },
      format: 'number',
    },
  },
  {
    id: 'invoice-status',
    name: 'Invoice Status',
    description: 'Pie chart showing invoice status distribution',
    category: 'Financial',
    widget: {
      type: widgetTypes.CHART_PIE,
      title: 'Invoice Status',
      icon: '📊',
      color: '#007AFF',
      dataSource: dataSources.CUSTOM,
      dataPath: 'analytics.invoices.byStatus',
      size: { width: 2, height: 2 },
    },
  },
  
  // System Widgets
  {
    id: 'system-health',
    name: 'System Health',
    description: 'Overall system health status',
    category: 'System',
    widget: {
      type: widgetTypes.METRIC,
      title: 'System Health',
      icon: '🏥',
      color: '#34C759',
      dataSource: dataSources.SYSTEM_HEALTH,
      dataPath: 'overall',
      size: { width: 1, height: 1 },
    },
  },
  {
    id: 'api-requests',
    name: 'API Requests',
    description: 'Total API requests count',
    category: 'System',
    widget: {
      type: widgetTypes.METRIC,
      title: 'API Requests',
      icon: '📡',
      color: '#007AFF',
      dataSource: dataSources.METRICS,
      dataPath: 'overview.totalRequests',
      size: { width: 1, height: 1 },
      format: 'number',
    },
  },
  {
    id: 'error-rate',
    name: 'Error Rate',
    description: 'Display error rate percentage',
    category: 'System',
    widget: {
      type: widgetTypes.METRIC,
      title: 'Error Rate',
      icon: '⚠️',
      color: '#FF3B30',
      dataSource: dataSources.METRICS,
      dataPath: 'overview.errorRate',
      size: { width: 1, height: 1 },
      format: 'percentage',
    },
  },
];

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category) {
  return widgetTemplates.filter(t => t.category === category);
}

/**
 * Get all categories
 */
export function getCategories() {
  return Array.from(new Set(widgetTemplates.map(t => t.category)));
}

/**
 * Get template by ID
 */
export function getTemplateById(id) {
  return widgetTemplates.find(t => t.id === id);
}

/**
 * Search templates
 */
export function searchTemplates(query) {
  const lowerQuery = query.toLowerCase();
  return widgetTemplates.filter(t =>
    t.name.toLowerCase().includes(lowerQuery) ||
    t.description.toLowerCase().includes(lowerQuery) ||
    t.category.toLowerCase().includes(lowerQuery)
  );
}

export default {
  templates: widgetTemplates,
  getTemplatesByCategory,
  getCategories,
  getTemplateById,
  searchTemplates,
};

