/**
 * API Service
 * Handles all API communication with the backend
 * 
 * @module services/apiService
 * @description Centralized API client with retry logic, error handling, and request interceptors.
 * Provides methods for all backend API endpoints including health, CRUD operations, and specialized services.
 * 
 * @example
 * import apiService from './services/apiService';
 * 
 * // Set API key
 * apiService.setApiKey('your-api-key');
 * 
 * // Make API call
 * const customers = await apiService.getCustomers();
 */

import axios from 'axios';
import logger from './logger';

const log = logger.withContext('APIService');

// Default API base URL
const DEFAULT_API_BASE_URL = 'http://localhost:4000/api/v1';

let API_BASE_URL = DEFAULT_API_BASE_URL;
let isInitialized = false;
let initPromise = null;
let configServiceModule = null; // Will be set by App.jsx after modules load

// Create axios instance with interceptors for retry logic
// Initialize with default URL, will be updated during initialization
const isBrowserHttpOrigin =
  typeof window !== 'undefined' &&
  !window.electronAPI &&
  /^https?:$/i.test(window.location?.protocol || '');

const apiClient = axios.create({
  baseURL: DEFAULT_API_BASE_URL,
  timeout: 30000, // Increased timeout for retries
  withCredentials: isBrowserHttpOrigin,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Set configService module reference (called from App.jsx after modules are loaded)
function setConfigServiceModule(configService) {
  configServiceModule = configService;
}

// Initialize config service and set up API client
const initializeApiService = async () => {
  if (isInitialized) return;
  if (initPromise) return initPromise;
  
  initPromise = (async () => {
    try {
      // Try to use configService if available (set by App.jsx)
      if (configServiceModule) {
        await configServiceModule.init();
        API_BASE_URL = configServiceModule.getApiBaseUrl();
        apiClient.defaults.baseURL = API_BASE_URL;
        isInitialized = true;
        log.debug('API client initialized with base URL:', API_BASE_URL);
      } else {
        // Use default if configService not available yet
        API_BASE_URL = DEFAULT_API_BASE_URL;
        apiClient.defaults.baseURL = API_BASE_URL;
        isInitialized = true;
        log.debug('API client initialized with default URL:', API_BASE_URL);
      }
    } catch (error) {
      log.error('Error initializing API service', error);
      // Use default URL on error
      API_BASE_URL = DEFAULT_API_BASE_URL;
      apiClient.defaults.baseURL = API_BASE_URL;
      isInitialized = true;
    }
  })();
  
  return initPromise;
};

// Request interceptor for retry logic and initialization check
apiClient.interceptors.request.use(
  async (config) => {
    // Ensure service is initialized before making requests
    await initializeApiService();
    
    // Add retry count if not present
    if (!config.retryCount) {
      config.retryCount = 0;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for retry logic
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    
    // Don't retry if retry count exceeded or no config
    if (!config || config.retryCount >= 3) {
      return Promise.reject(error);
    }

    // Only retry on network errors or 5xx errors
    const shouldRetry = 
      !error.response || // Network error
      (error.response.status >= 500 && error.response.status < 600); // Server error

    if (shouldRetry) {
      config.retryCount = (config.retryCount || 0) + 1;
      const delay = Math.min(1000 * Math.pow(2, config.retryCount - 1), 5000); // Exponential backoff, max 5s
      
      log.debug(`Retrying request (attempt ${config.retryCount}/3) after ${delay}ms:`, config.url);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      return apiClient(config);
    }

    return Promise.reject(error);
  }
);

// Store API key
let apiKey = null;

// Create apiService object using a function to avoid initialization order issues
function createApiService() {
  return {
  /**
   * Set the API key for authentication
   * @param {string} key - The API key to use for authentication
   */
  setApiKey(key) {
    // Ensure service is initialized (fire and forget)
    initializeApiService().catch(err => log.error('Error initializing API service', err));
    
    apiKey = key;
    if (apiKey) {
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${apiKey}`;
    } else {
      delete apiClient.defaults.headers.common['Authorization'];
    }
  },

  /**
   * Get the current API key
   * @returns {string|null} The current API key or null if not set
   */
  getApiKey() {
    return apiKey;
  },

  // Health endpoints
  
  /**
   * Get system health status
   * @returns {Promise<Object>} System health data including status, uptime, and metrics
   */
  async getSystemHealth() {
    const response = await apiClient.get('/health/system');
    return response.data.data;
  },

  /**
   * Get database health status
   * @returns {Promise<Object>} Database health data including connection status and metrics
   */
  async getDatabaseHealth() {
    const response = await apiClient.get('/health/database');
    return response.data.data;
  },

  async getEndpointHealth(includeAll = false) {
    const params = includeAll ? { all: 'true' } : {};
    const response = await apiClient.get('/health/endpoints', { params });
    // Backend returns: { data: endpoints[], summary: {...} }
    // We want to return the whole object with data and summary
    if (response.data && response.data.data) {
      return response.data; // Already has { data: [...], summary: {...} }
    }
    // Fallback: if structure is different, wrap it
    return {
      data: Array.isArray(response.data) ? response.data : [],
      summary: response.data.summary || { total: 0, healthy: 0, degraded: 0, down: 0 },
    };
  },

  async getHealthMetrics() {
    const response = await apiClient.get('/health/metrics');
    return response.data.data;
  },

  async resetHealthMetrics() {
    const response = await apiClient.post('/health/reset-metrics');
    return response.data.data;
  },

  // Cost Savings endpoints
  async getCostSavingsSummary() {
    const response = await apiClient.get('/cost-savings/summary');
    return response.data.data;
  },

  async getCostSavingsMonthly() {
    const response = await apiClient.get('/cost-savings/monthly');
    return response.data.data;
  },

  async getEndpointMetrics(method, path) {
    const response = await apiClient.get(`/health/endpoints/${method}/${path}`);
    return response.data.data;
  },

  // All other endpoints (jobs, customers, etc.)
  async getJobs() {
    const response = await apiClient.get('/jobs');
    return response.data.data;
  },

  // Customer CRUD
  
  /**
   * Get all customers
   * @returns {Promise<Array>} Array of customer objects
   */
  async getCustomers() {
    const response = await apiClient.get('/customers');
    return response.data.data;
  },

  /**
   * Get a single customer by ID
   * @param {string|number} id - Customer ID
   * @returns {Promise<Object>} Customer object
   */
  async getCustomer(id) {
    const response = await apiClient.get(`/customers/${id}`);
    return response.data.data;
  },

  /**
   * Create a new customer
   * @param {Object} data - Customer data (name, email, phone, address, etc.)
   * @returns {Promise<Object>} Created customer object
   */
  async createCustomer(data) {
    const response = await apiClient.post('/customers', data);
    return response.data.data;
  },

  /**
   * Update an existing customer
   * @param {string|number} id - Customer ID
   * @param {Object} data - Updated customer data
   * @returns {Promise<Object>} Updated customer object
   */
  async updateCustomer(id, data) {
    const response = await apiClient.put(`/customers/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a customer
   * @param {string|number} id - Customer ID
   * @returns {Promise<Object>} Deletion confirmation
   */
  async deleteCustomer(id) {
    const response = await apiClient.delete(`/customers/${id}`);
    return response.data.data;
  },

  /**
   * Bulk update customers
   * @param {Array<string>} ids - Array of customer IDs
   * @param {Object} data - Update data to apply to all customers
   * @returns {Promise<Object>} Update result with count
   */
  async bulkUpdateCustomers(ids, data) {
    const response = await apiClient.post('/customers/bulk-update', { ids, data });
    return response.data.data;
  },

  /**
   * Bulk delete customers
   * @param {Array<string>} ids - Array of customer IDs
   * @returns {Promise<Object>} Deletion result with count
   */
  async bulkDeleteCustomers(ids) {
    const response = await apiClient.post('/customers/bulk-delete', { ids });
    return response.data.data;
  },

  /**
   * Export customers
   * @param {string} format - Export format (csv, json, excel)
   * @param {Object} filters - Optional filters for export
   * @returns {Promise<Blob>} Exported file blob
   */
  async exportCustomers(format = 'csv', filters = {}) {
    const params = new URLSearchParams({ format, ...filters });
    const response = await apiClient.get(`/customers/export?${params}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Job CRUD
  async getJob(id) {
    const response = await apiClient.get(`/jobs/${id}`);
    return response.data.data;
  },

  async createJob(data) {
    const response = await apiClient.post('/jobs', data);
    return response.data.data;
  },

  async updateJob(id, data) {
    const response = await apiClient.put(`/jobs/${id}`, data);
    return response.data.data;
  },

  async updateJobStatus(id, status) {
    const response = await apiClient.patch(`/jobs/${id}/status`, { status });
    return response.data.data;
  },

  async deleteJob(id) {
    const response = await apiClient.delete(`/jobs/${id}`);
    return response.data.data;
  },

  /**
   * Bulk update jobs
   * @param {Array<string>} ids - Array of job IDs
   * @param {Object} data - Update data to apply to all jobs
   * @returns {Promise<Object>} Update result with count
   */
  async bulkUpdateJobs(ids, data) {
    const response = await apiClient.post('/jobs/bulk-update', { ids, data });
    return response.data.data;
  },

  /**
   * Bulk delete jobs
   * @param {Array<string>} ids - Array of job IDs
   * @returns {Promise<Object>} Deletion result with count
   */
  async bulkDeleteJobs(ids) {
    const response = await apiClient.post('/jobs/bulk-delete', { ids });
    return response.data.data;
  },

  /**
   * Export jobs
   * @param {string} format - Export format (csv, json, excel)
   * @param {Object} filters - Optional filters for export
   * @returns {Promise<Blob>} Exported file blob
   */
  async exportJobs(format = 'csv', filters = {}) {
    const params = new URLSearchParams({ format, ...filters });
    const response = await apiClient.get(`/jobs/export?${params}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Quote/Estimate CRUD
  async getQuotes() {
    const response = await apiClient.get('/quotes');
    return response.data.data;
  },

  async getQuote(id) {
    const response = await apiClient.get(`/quotes/${id}`);
    return response.data.data;
  },

  async createQuote(data) {
    const response = await apiClient.post('/quotes', data);
    return response.data.data;
  },

  async updateQuote(id, data) {
    const response = await apiClient.put(`/quotes/${id}`, data);
    return response.data.data;
  },

  async approveQuote(id) {
    const response = await apiClient.post(`/quotes/${id}/approve`);
    return response.data.data;
  },

  async rejectQuote(id, reason) {
    const response = await apiClient.post(`/quotes/${id}/reject`, { reason });
    return response.data.data;
  },

  /**
   * Bulk update quotes
   * @param {Array<string>} ids - Array of quote IDs
   * @param {Object} data - Update data to apply to all quotes
   * @returns {Promise<Object>} Update result with count
   */
  async bulkUpdateQuotes(ids, data) {
    const response = await apiClient.post('/quotes/bulk-update', { ids, data });
    return response.data.data;
  },

  /**
   * Bulk delete quotes
   * @param {Array<string>} ids - Array of quote IDs
   * @returns {Promise<Object>} Deletion result with count
   */
  async bulkDeleteQuotes(ids) {
    const response = await apiClient.post('/quotes/bulk-delete', { ids });
    return response.data.data;
  },

  /**
   * Export quotes
   * @param {string} format - Export format (csv, json, excel)
   * @param {Object} filters - Optional filters for export
   * @returns {Promise<Blob>} Exported file blob
   */
  async exportQuotes(format = 'csv', filters = {}) {
    const params = new URLSearchParams({ format, ...filters });
    const response = await apiClient.get(`/quotes/export?${params}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Invoice CRUD
  async getInvoices() {
    const response = await apiClient.get('/invoices');
    return response.data.data;
  },

  async getInvoice(id) {
    const response = await apiClient.get(`/invoices/${id}`);
    return response.data.data;
  },

  async createInvoice(data) {
    const response = await apiClient.post('/invoices', data);
    return response.data.data;
  },

  async updateInvoice(id, data) {
    const response = await apiClient.put(`/invoices/${id}`, data);
    return response.data.data;
  },

  // Employee CRUD
  async getEmployees() {
    const response = await apiClient.get('/employees');
    return response.data.data;
  },

  async getEmployee(id) {
    const response = await apiClient.get(`/employees/${id}`);
    return response.data.data;
  },

  async createEmployee(data) {
    const response = await apiClient.post('/employees', data);
    return response.data.data;
  },

  async updateEmployee(id, data) {
    const response = await apiClient.put(`/employees/${id}`, data);
    return response.data.data;
  },

  async deleteEmployee(id) {
    const response = await apiClient.delete(`/employees/${id}`);
    return response.data.data;
  },

  // Time Cards
  async getTimeCards(employeeId, startDate, endDate) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const response = await apiClient.get(`/employees/${employeeId}/time-cards?${params}`);
    return response.data.data;
  },

  async getAllTimeCards(startDate, endDate) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const response = await apiClient.get(`/time-cards?${params}`);
    return response.data.data;
  },

  async updateTimeCard(employeeId, timeCardId, data) {
    const response = await apiClient.put(`/employees/${employeeId}/time-cards/${timeCardId}`, data);
    return response.data.data;
  },

  async approveTimeCard(employeeId, timeCardId) {
    const response = await apiClient.put(`/employees/${employeeId}/time-cards/${timeCardId}/approve`);
    return response.data.data;
  },

  // Parts/Materials
  async getParts() {
    try {
      log.debug('Getting parts from:', apiClient.defaults.baseURL + '/parts');
      const response = await apiClient.get('/parts');
      log.debug('Parts response status:', response.status);
      return response.data.data;
    } catch (error) {
      log.error('Error in getParts', error);
      throw error;
    }
  },

  async getPart(id) {
    const response = await apiClient.get(`/parts/${id}`);
    return response.data.data;
  },

  async createPart(data) {
    const response = await apiClient.post('/parts', data);
    return response.data.data;
  },

  async updatePart(id, data) {
    const response = await apiClient.put(`/parts/${id}`, data);
    return response.data.data;
  },

  async deletePart(id) {
    const response = await apiClient.delete(`/parts/${id}`);
    return response.data.data;
  },

  // Emails
  async getEmails(folder, limit) {
    const params = new URLSearchParams();
    if (folder) params.append('folder', folder);
    if (limit) params.append('limit', limit);
    const response = await apiClient.get(`/emails?${params}`);
    return response.data.data;
  },

  async getEmail(id) {
    const response = await apiClient.get(`/emails/${id}`);
    return response.data.data;
  },

  async sendEmail(data) {
    const response = await apiClient.post('/emails/send', data);
    return response.data.data;
  },

  async replyToEmail(id, data) {
    const response = await apiClient.post(`/emails/${id}/reply`, data);
    return response.data.data;
  },

  async approveEmail(id, approvedBy) {
    const response = await apiClient.post(`/emails/${id}/approve`, { approvedBy });
    return response.data.data;
  },

  async approveInvoice(id) {
    const response = await apiClient.post(`/invoices/${id}/approve`);
    return response.data.data;
  },

  async generateInvoiceFromJob(jobId, options = {}) {
    const response = await apiClient.post(`/invoices/jobs/${jobId}/generate-invoice`, options);
    return response.data.data;
  },

  async markInvoicePaid(id) {
    const response = await apiClient.post(`/invoices/${id}/mark-paid`);
    return response.data.data;
  },

  async voidInvoice(id, reason) {
    const response = await apiClient.post(`/invoices/${id}/void`, reason ? { reason } : {});
    return response.data.data;
  },

  async deleteInvoice(id) {
    const response = await apiClient.delete(`/invoices/${id}`);
    return response.data.data;
  },

  /**
   * Bulk update invoices
   * @param {Array<string>} ids - Array of invoice IDs
   * @param {Object} data - Update data to apply to all invoices
   * @returns {Promise<Object>} Update result with count
   */
  async bulkUpdateInvoices(ids, data) {
    const response = await apiClient.post('/invoices/bulk-update', { ids, data });
    return response.data.data;
  },

  /**
   * Bulk delete invoices
   * @param {Array<string>} ids - Array of invoice IDs
   * @returns {Promise<Object>} Deletion result with count
   */
  async bulkDeleteInvoices(ids) {
    const response = await apiClient.post('/invoices/bulk-delete', { ids });
    return response.data.data;
  },

  /**
   * Export invoices
   * @param {string} format - Export format (csv, json, excel)
   * @param {Object} filters - Optional filters for export
   * @returns {Promise<Blob>} Exported file blob
   */
  async exportInvoices(format = 'csv', filters = {}) {
    const params = new URLSearchParams({ format, ...filters });
    const response = await apiClient.get(`/invoices/export?${params}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  // Payment methods
  async recordCustomerPayment(data) {
    const response = await apiClient.post('/payments/customer', data);
    return response.data.data;
  },

  async getScheduledSupplierPayments() {
    const response = await apiClient.get('/payments/supplier/scheduled');
    return response.data.data;
  },

  async getSupplierPaymentsByJob(jobId) {
    const response = await apiClient.get(`/payments/supplier/by-job/${jobId}`);
    return response.data;
  },

  async getCashFlow() {
    const response = await apiClient.get('/payments/cash-flow');
    return response.data.data;
  },

  async unscheduleSupplierPayment(id) {
    const response = await apiClient.post(`/payments/supplier/${id}/unschedule`);
    return response.data.data;
  },

  // Scheduling
  async getSchedule(startDate, endDate) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const response = await apiClient.get(`/scheduling?${params}`);
    return response.data.data;
  },

  async createScheduleItem(data) {
    const response = await apiClient.post('/scheduling', data);
    return response.data.data;
  },

  async updateScheduleItem(id, data) {
    const response = await apiClient.put(`/scheduling/${id}`, data);
    return response.data.data;
  },

  async deleteScheduleItem(id) {
    const response = await apiClient.delete(`/scheduling/${id}`);
    return response.data.data;
  },

  async getAIAgents() {
    const response = await apiClient.get('/ai-agents');
    return response.data.data;
  },

  async getAIAgent(agentId) {
    const response = await apiClient.get(`/ai-agents/${agentId}`);
    return response.data.data;
  },

  async updateAIAgentContext(agentId, context) {
    const response = await apiClient.put(`/ai-agents/${agentId}/context`, { context });
    return response.data.data;
  },

  async testAgent(agentId, options) {
    const response = await apiClient.post(`/ai-agents/${agentId}/test`, options);
    return response.data.data.result;
  },

  async masterAIChat(messages, availableAgents = []) {
    const response = await apiClient.post('/master-ai/chat', {
      messages,
      availableAgents,
    });
    return response.data.data;
  },

  async executeAgentCommand(agentId, task, context) {
    const response = await apiClient.post('/master-ai/execute-command', {
      agentId,
      task,
      context,
    });
    return response.data.data;
  },

  async chatWithMasterAIStream(messages, availableAgents, onChunk, onComplete, onError) {
    try {
      // Get base URL without /api/v1 suffix (apiClient already includes it)
      const baseURL = apiClient.defaults.baseURL.replace('/api/v1', '');
      const apiKey = apiClient.defaults.headers.common['Authorization']?.replace('Bearer ', '') || apiService.getApiKey();
      
      const response = await fetch(`${baseURL}/api/master-ai/chat/stream`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ messages, availableAgents }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullResponse = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'chunk') {
                fullResponse += data.content;
                if (onChunk) onChunk(data.content, fullResponse);
              } else if (data.type === 'complete') {
                fullResponse = data.response || fullResponse;
                if (onComplete) onComplete(fullResponse, data.commands);
              } else if (data.type === 'error') {
                if (onError) onError(new Error(data.message));
                else throw new Error(data.message);
              }
            } catch (parseError) {
              log.error('Error parsing SSE data', parseError);
            }
          }
        }
      }
    } catch (error) {
      if (onError) onError(error);
      else throw error;
    }
  },

  async executeMasterAICommandStream(agentId, task, onChunk, onComplete, onError) {
    try {
      // Get base URL without /api/v1 suffix (apiClient already includes it)
      const baseURL = apiClient.defaults.baseURL.replace('/api/v1', '');
      const apiKey = apiClient.defaults.headers.common['Authorization']?.replace('Bearer ', '') || apiService.getApiKey();
      
      const response = await fetch(`${baseURL}/api/master-ai/execute-command/stream`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ agentId, task }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullResult = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'chunk') {
                fullResult += data.content;
                if (onChunk) onChunk(data.content, fullResult);
              } else if (data.type === 'complete') {
                fullResult = data.result || fullResult;
                if (onComplete) onComplete(fullResult);
              } else if (data.type === 'error') {
                if (onError) onError(new Error(data.message));
                else throw new Error(data.message);
              }
            } catch (parseError) {
              log.error('Error parsing SSE data', parseError);
            }
          }
        }
      }
    } catch (error) {
      if (onError) onError(error);
      else throw error;
    }
  },

  // Bookkeeping endpoints
  async categorizeTransaction(description, amount, type, date) {
    const response = await apiClient.post('/bookkeeping/categorize', {
      description,
      amount,
      type,
      date,
    });
    return response.data.data;
  },

  async reconcileTransactions(startDate, endDate) {
    const response = await apiClient.post('/bookkeeping/reconcile', {
      startDate,
      endDate,
    });
    return response.data.data;
  },

  async generateFinancialReport(startDate, endDate, reportType) {
    const response = await apiClient.post('/bookkeeping/report', {
      startDate,
      endDate,
      reportType,
    });
    return response.data.data;
  },

  async getFinancialTrends(months = 12) {
    const response = await apiClient.get(`/bookkeeping/trends?months=${months}`);
    return response.data.data;
  },

  // Tax endpoints
  async calculateSalesTax(amount, state, city) {
    const response = await apiClient.post('/tax/calculate-sales-tax', {
      amount,
      state,
      city,
    });
    return response.data.data;
  },

  async categorizeTaxExpense(description, amount, category) {
    const response = await apiClient.post('/tax/categorize-expense', {
      description,
      amount,
      category,
    });
    return response.data.data;
  },

  async generateTaxSummary(startDate, endDate) {
    const response = await apiClient.post('/tax/summary', {
      startDate,
      endDate,
    });
    return response.data.data;
  },

  async prepareTaxDocument(documentType, year) {
    const response = await apiClient.post('/tax/prepare-document', {
      documentType,
      year,
    });
    return response.data.data;
  },

  // Compliance Scanner endpoints
  async scanComplianceDocument(documentText, documentImageUrl) {
    const response = await apiClient.post('/compliance-scanner/scan', {
      documentText,
      documentImageUrl,
    });
    return response.data.data;
  },

  async getComplianceStatus() {
    const response = await apiClient.get('/compliance-scanner/status');
    return response.data.data;
  },

  async getMissingComplianceRequirements(businessType, state) {
    const response = await apiClient.get(
      `/compliance-scanner/missing-requirements?businessType=${businessType}&state=${state}`
    );
    return response.data.data;
  },

  // Legal Aid endpoints
  async reviewContract(contractText, contractType) {
    const response = await apiClient.post('/legal-aid/review-contract', {
      contractText,
      contractType,
    });
    return response.data.data;
  },

  async answerLegalQuestion(question) {
    const response = await apiClient.post('/legal-aid/answer-question', {
      question,
    });
    return response.data.data;
  },

  async identifyLegalRisks(contracts, employees, customers, recentIssues) {
    const response = await apiClient.post('/legal-aid/identify-risks', {
      contracts,
      employees,
      customers,
      recentIssues,
    });
    return response.data.data;
  },

  async draftLegalDocument(documentType, requirements) {
    const response = await apiClient.post('/legal-aid/draft-document', {
      documentType,
      requirements,
    });
    return response.data.data;
  },

  // QuickBooks endpoints
  async configureQuickBooks(config) {
    const response = await apiClient.post('/quickbooks/configure', config);
    return response.data;
  },

  async getQuickBooksStatus() {
    const response = await apiClient.get('/quickbooks/status');
    return response.data.data;
  },

  async exportInvoiceToQuickBooks(invoiceId) {
    const response = await apiClient.post(`/quickbooks/invoices/${invoiceId}/export`);
    return response.data.data;
  },

  async exportSupplierInvoiceToQuickBooks(supplierInvoiceId) {
    const response = await apiClient.post(`/quickbooks/supplier-invoices/${supplierInvoiceId}/export`);
    return response.data.data;
  },

  async batchExportToQuickBooks(invoiceIds, supplierInvoiceIds) {
    const response = await apiClient.post('/quickbooks/batch-export', {
      invoiceIds,
      supplierInvoiceIds,
    });
    return response.data.data;
  },

  async getReconciliationReport(startDate, endDate) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    const response = await apiClient.get(`/quickbooks/reconciliation?${params.toString()}`);
    return response.data.data;
  },

  async getPendingReconciliation() {
    const response = await apiClient.get('/quickbooks/reconciliation/pending');
    return response.data.data;
  },

  // Plaid/Bank Account endpoints
  async getBankAccounts(activeOnly = false) {
    const response = await apiClient.get(`/bank-accounts?activeOnly=${activeOnly}`);
    return response.data.data;
  },

  async syncBankAccount(accountId) {
    const response = await apiClient.post(`/bank-accounts/${accountId}/sync`);
    return response.data.data;
  },

  async getBankAccountTransactions(accountId, startDate, endDate, matched) {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    if (matched !== undefined) params.append('matched', matched);
    const response = await apiClient.get(`/bank-accounts/${accountId}/transactions?${params.toString()}`);
    return response.data.data;
  },

  // Backend Service Control endpoints
  async getBackendServiceStatus() {
    const response = await apiClient.get('/service/status');
    return response.data.data;
  },

  async restartBackendService() {
    const response = await apiClient.post('/service/restart');
    return response.data.data;
  },

  async stopBackendService() {
    const response = await apiClient.post('/service/stop');
    return response.data.data;
  },

  async fixBackendService() {
    const response = await apiClient.post('/service/fix');
    return response.data.data;
  },

  async getServerProcesses() {
    const response = await apiClient.get('/service/processes');
    return response.data.data;
  },

  // Database Utilities endpoints
  async getDatabaseStatus() {
    try {
      log.debug('Getting database status...');
      const response = await apiClient.get('/database-utilities/status');
      // Handle both response.data.data and response.data structures
      if (response.data && response.data.data) {
        return response.data.data;
      }
      return response.data;
    } catch (error) {
      log.error('Error getting database status', error);
      throw error;
    }
  },

  async repairDatabaseTable(tableName) {
    const response = await apiClient.post(`/database-utilities/repair/${tableName}`);
    return response.data;
  },

  async clearDatabaseTable(tableName, isCritical = false) {
    try {
      log.debug('Clearing table:', tableName, 'isCritical:', isCritical);
      const requestBody = {
        confirm: true,
      };
      if (isCritical) {
        requestBody.force = true;
      }
      
      const response = await apiClient.post(`/database-utilities/clear/${tableName}`, requestBody);
      
      // Return the full response data structure
      if (response.data) {
        return response.data;
      }
      return { success: true, data: response.data };
    } catch (error) {
      log.error('Error clearing database table', error);
      throw error;
    }
  },

  async optimizeDatabase() {
    const response = await apiClient.post('/database-utilities/optimize', {
      confirm: true,
    });
    return response.data;
  },

  async getBackupStatus() {
    const response = await apiClient.get('/database-utilities/backup-status');
    return response.data.data;
  },

  async backupTable(tableName) {
    const response = await apiClient.post(`/database-utilities/backup/${tableName}`);
    return response.data;
  },

  async restoreTable(tableName, backupFile) {
    const response = await apiClient.post(`/database-utilities/restore/${tableName}`, {
      backupFile,
      confirm: true,
    });
    return response.data;
  },

  async backupFullDatabase() {
    const response = await apiClient.post('/database-utilities/backup-full', {
      confirm: true,
    });
    return response.data;
  },

  async restoreFullDatabase(backupFile) {
    const response = await apiClient.post('/database-utilities/restore-full', {
      backupFile,
      confirm: true,
      force: true,
    });
    return response.data;
  },

  // Add more endpoints as needed...

  /**
   * Update API base URL
   */
  async updateApiBaseUrl(url) {
    await initializeApiService(); // Ensure initialized first
    if (configServiceModule) {
      await configServiceModule.setApiBaseUrl(url);
    }
    API_BASE_URL = url;
    apiClient.defaults.baseURL = url;
    log.debug('API base URL updated:', url);
  },

  /**
   * Get API base URL
   */
  getApiBaseUrl() {
    // Return current API_BASE_URL instead of accessing configService
    // This avoids potential circular dependency issues
    return API_BASE_URL;
  },

  // Reporting endpoints
  async getRevenueReport(filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.customerId) params.append('customerId', filters.customerId);

    const response = await apiClient.get(`/reports/revenue?${params.toString()}`);
    return response.data.data;
  },

  async getExpenseReport(filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.category) params.append('category', filters.category);

    const response = await apiClient.get(`/reports/expenses?${params.toString()}`);
    return response.data.data;
  },

  async getProfitLossReport(filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);

    const response = await apiClient.get(`/reports/profit-loss?${params.toString()}`);
    return response.data.data;
  },

  async getJobCompletionReport(filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.employeeId) params.append('employeeId', filters.employeeId);

    const response = await apiClient.get(`/reports/jobs?${params.toString()}`);
    return response.data.data;
  },

  async getEmployeePerformanceReport(employeeId, filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);

    const response = await apiClient.get(`/reports/employees/${employeeId}?${params.toString()}`);
    return response.data.data;
  },

  async getMaterialUsageReport(filters = {}) {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.jobId) params.append('jobId', filters.jobId);

    const response = await apiClient.get(`/reports/materials?${params.toString()}`);
    return response.data.data;
  },

  getCashFlowReport: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    const response = await apiClient.get(`/reports/cash-flow?${params.toString()}`);
    return response.data.data;
  },

  getTaxReport: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    const response = await apiClient.get(`/reports/tax?${params.toString()}`);
    return response.data.data;
  },

  getCustomerReport: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    const response = await apiClient.get(`/reports/customers?${params.toString()}`);
    return response.data.data;
  },

  getScheduleReport: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.startDate) params.append('startDate', filters.startDate);
    if (filters.endDate) params.append('endDate', filters.endDate);
    if (filters.employeeId) params.append('employeeId', filters.employeeId);
    const response = await apiClient.get(`/reports/schedule?${params.toString()}`);
    return response.data.data;
  },

  // Custom Report Builder
  getCustomReportFields: async (dataSource) => {
    const params = dataSource ? `?dataSource=${dataSource}` : '';
    const response = await apiClient.get(`/reports/custom/fields${params}`);
    return response.data.data;
  },

  getCustomReportDataSources: async () => {
    const response = await apiClient.get('/reports/custom/data-sources');
    return response.data.data;
  },

  executeCustomReport: async (reportDefinition) => {
    const response = await apiClient.post('/reports/custom/execute', reportDefinition);
    return response.data;
  },

  validateCustomReport: async (reportDefinition) => {
    const response = await apiClient.post('/reports/custom/validate', reportDefinition);
    return response.data;
  },

  // Advanced Analytics
  generateForecast: async (metric, startDate, endDate, periods = 30, method = 'linear') => {
    const response = await apiClient.post('/reports/analytics/forecast', {
      metric,
      startDate,
      endDate,
      periods,
      method,
    });
    return response.data.data;
  },

  detectAnomalies: async (metric, startDate, endDate, sensitivity = 'medium') => {
    const response = await apiClient.post('/reports/analytics/anomalies', {
      metric,
      startDate,
      endDate,
      sensitivity,
    });
    return response.data.data;
  },

  analyzeTrend: async (metric, startDate, endDate) => {
    const response = await apiClient.post('/reports/analytics/trend', {
      metric,
      startDate,
      endDate,
    });
    return response.data.data;
  },

  findCorrelation: async (metric1, metric2, startDate, endDate) => {
    const response = await apiClient.post('/reports/analytics/correlation', {
      metric1,
      metric2,
      startDate,
      endDate,
    });
    return response.data.data;
  },

  // Payroll Management
  getPayrollRuns: async (params = {}) => {
    const queryParams = new URLSearchParams(params).toString();
    const response = await apiClient.get(`/payroll/runs${queryParams ? `?${queryParams}` : ''}`);
    const payload = response.data?.data ?? response.data;
    return Array.isArray(payload) ? payload : (payload?.runs || []);
  },

  getPayrollRun: async (id) => {
    const response = await apiClient.get(`/payroll/runs/${id}`);
    return response.data?.data || response.data;
  },

  createPayrollRun: async (data) => {
    const response = await apiClient.post('/payroll/runs', data);
    return response.data?.data || response.data;
  },

  approvePayrollRun: async (id) => {
    const response = await apiClient.post(`/payroll/runs/${id}/approve`);
    return response.data?.data || response.data;
  },

  processPayrollRun: async (id) => {
    const response = await apiClient.post(`/payroll/runs/${id}/process`);
    return response.data?.data || response.data;
  },

  getPayrollEntry: async (id) => {
    const response = await apiClient.get(`/payroll/entries/${id}`);
    return response.data?.data || response.data;
  },

  getEmployeePayrollHistory: async (userId, params = {}) => {
    const queryParams = new URLSearchParams(params).toString();
    const response = await apiClient.get(`/payroll/employees/${userId}/history${queryParams ? `?${queryParams}` : ''}`);
    const payload = response.data?.data ?? response.data;
    return Array.isArray(payload) ? payload : (payload?.entries || []);
  },

  calculatePayroll: async (data) => {
    const response = await apiClient.post('/payroll/calculate', data);
    return response.data?.data || response.data;
  },

  // Employee Bank Accounts
  getEmployeeBankAccounts: async (params = {}) => {
    const queryParams = new URLSearchParams(params).toString();
    const response = await apiClient.get(`/employee-bank-accounts${queryParams ? `?${queryParams}` : ''}`);
    return response.data?.data || response.data;
  },

  getEmployeeBankAccount: async (id) => {
    const response = await apiClient.get(`/employee-bank-accounts/${id}`);
    return response.data?.data || response.data;
  },

  createEmployeeBankAccount: async (data) => {
    const response = await apiClient.post('/employee-bank-accounts', data);
    return response.data?.data || response.data;
  },

  updateEmployeeBankAccount: async (id, data) => {
    const response = await apiClient.put(`/employee-bank-accounts/${id}`, data);
    return response.data?.data || response.data;
  },

  deleteEmployeeBankAccount: async (id) => {
    const response = await apiClient.delete(`/employee-bank-accounts/${id}`);
    return response.data;
  },

  // Payroll Summary Endpoints
  getPayrollSummary: async (startDate, endDate) => {
    const params = new URLSearchParams({ startDate, endDate }).toString();
    const response = await apiClient.get(`/bookkeeping/payroll-summary?${params}`);
    return response.data?.data || response.data;
  },

  getPayrollTaxSummary: async (startDate, endDate) => {
    const params = new URLSearchParams({ startDate, endDate }).toString();
    const response = await apiClient.get(`/tax/payroll-tax-summary?${params}`);
    return response.data?.data || response.data;
  },
  };
}

// Create and export apiService instance
const apiService = createApiService();

// Export apiClient and apiService at the end to ensure everything is initialized
export { apiClient, setConfigServiceModule };
export { apiService };
export default apiService;

