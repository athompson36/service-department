/**
 * Dashboard Service
 * Manages dashboard configuration, widgets, and layouts
 */

// In a real app, this would use localStorage or a backend API
// For now, using localStorage for persistence

const STORAGE_KEY = 'dashboard_config';

export const widgetTypes = {
  METRIC: 'metric',
  CHART_LINE: 'chart_line',
  CHART_BAR: 'chart_bar',
  CHART_PIE: 'chart_pie',
  TABLE: 'table',
  CUSTOM: 'custom',
  BACKEND_SERVICE: 'backend_service',
};

export const dataSources = {
  SYSTEM_HEALTH: 'system_health',
  METRICS: 'metrics',
  JOBS: 'jobs',
  CUSTOMERS: 'customers',
  EMPLOYEES: 'employees',
  AI_AGENTS: 'ai_agents',
  ENDPOINTS: 'endpoints',
  COST_SAVINGS: 'cost_savings',
  CUSTOM: 'custom',
};

export const dashboardService = {
  /**
   * Get dashboard configuration
   */
  async getConfig() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (error) {
      console.error('Error loading dashboard config:', error);
    }
    return this.getDefaultConfig();
  },

  /**
   * Save dashboard configuration
   */
  async saveConfig(config) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (error) {
      console.error('Error saving dashboard config:', error);
      throw error;
    }
  },

  /**
   * Get default configuration
   */
  getDefaultConfig() {
    return {
      widgets: [
        {
          id: 'system-status',
          type: widgetTypes.METRIC,
          title: 'System Status',
          icon: '🏥',
          color: '#34C759',
          dataSource: dataSources.SYSTEM_HEALTH,
          dataPath: 'overall',
          size: { width: 1, height: 1 },
          position: { x: 0, y: 0 },
          visible: true,
        },
        {
          id: 'database-status',
          type: widgetTypes.METRIC,
          title: 'Database Status',
          icon: '💾',
          color: '#34C759',
          dataSource: dataSources.SYSTEM_HEALTH,
          dataPath: 'database.status',
          size: { width: 1, height: 1 },
          position: { x: 1, y: 0 },
          visible: true,
        },
        {
          id: 'total-endpoints',
          type: widgetTypes.METRIC,
          title: 'Total Endpoints',
          icon: '🔌',
          color: '#007AFF',
          dataSource: dataSources.METRICS,
          dataPath: 'overview.totalEndpoints',
          size: { width: 1, height: 1 },
          position: { x: 2, y: 0 },
          visible: true,
        },
        {
          id: 'total-requests',
          type: widgetTypes.METRIC,
          title: 'Total Requests',
          icon: '📊',
          color: '#007AFF',
          dataSource: dataSources.METRICS,
          dataPath: 'overview.totalRequests',
          size: { width: 1, height: 1 },
          position: { x: 3, y: 0 },
          visible: true,
        },
        {
          id: 'endpoint-status-chart',
          type: widgetTypes.CHART_PIE,
          title: 'Endpoint Status Distribution',
          icon: '📊',
          color: '#007AFF',
          dataSource: dataSources.METRICS,
          dataPath: 'status',
          size: { width: 2, height: 2 },
          position: { x: 0, y: 1 },
          visible: true,
        },
        {
          id: 'response-time-chart',
          type: widgetTypes.CHART_BAR,
          title: 'Top Endpoints by Response Time',
          icon: '⚡',
          color: '#007AFF',
          dataSource: dataSources.METRICS,
          dataPath: 'topEndpoints',
          size: { width: 2, height: 2 },
          position: { x: 2, y: 1 },
          visible: true,
        },
        {
          id: 'backend-service-control',
          type: widgetTypes.BACKEND_SERVICE,
          title: 'Backend Service Control',
          icon: '🖥️',
          color: '#007AFF',
          size: { width: 2, height: 2 },
          position: { x: 0, y: 3 },
          visible: true,
        },
      ],
      layout: {
        columns: 4,
        rowHeight: 100,
        gap: 20,
      },
      version: 1,
    };
  },

  /**
   * Reset to default configuration
   */
  async resetConfig() {
    const defaultConfig = this.getDefaultConfig();
    await this.saveConfig(defaultConfig);
    return defaultConfig;
  },
};

