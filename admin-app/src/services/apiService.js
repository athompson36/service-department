/**
 * API Service
 * Handles all API communication with the backend
 */

import axios from 'axios';

// Initialize API base URL
let API_BASE_URL = 'http://192.168.4.100:4000/api/v1';

// Get API base URL from Electron if available
if (window.electronAPI) {
  window.electronAPI.getApiBaseUrl().then(url => {
    API_BASE_URL = url;
    apiClient.defaults.baseURL = API_BASE_URL;
  });
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Store API key
let apiKey = null;

export const apiService = {
  setApiKey(key) {
    apiKey = key;
    if (apiKey) {
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${apiKey}`;
    } else {
      delete apiClient.defaults.headers.common['Authorization'];
    }
  },

  getApiKey() {
    return apiKey;
  },

  // Health endpoints
  async getSystemHealth() {
    const response = await apiClient.get('/health/system');
    return response.data.data;
  },

  async getDatabaseHealth() {
    const response = await apiClient.get('/health/database');
    return response.data.data;
  },

  async getEndpointHealth() {
    const response = await apiClient.get('/health/endpoints');
    return response.data;
  },

  async getHealthMetrics() {
    const response = await apiClient.get('/health/metrics');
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

  async getCustomers() {
    const response = await apiClient.get('/customers');
    return response.data.data;
  },

  async getQuotes() {
    const response = await apiClient.get('/quotes');
    return response.data.data;
  },

  async getInvoices() {
    const response = await apiClient.get('/invoices');
    return response.data.data;
  },

  async getEmployees() {
    const response = await apiClient.get('/employees');
    return response.data.data;
  },

  async getAIAgents() {
    const response = await apiClient.get('/ai-agents');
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
      const baseURL = apiClient.defaults.baseURL;
      const apiKey = apiClient.defaults.headers.common['x-api-key'] || localStorage.getItem('admin_api_key');
      
      const response = await fetch(`${baseURL}/master-ai/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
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
              console.error('Error parsing SSE data:', parseError);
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
      const baseURL = apiClient.defaults.baseURL;
      const apiKey = apiClient.defaults.headers.common['x-api-key'] || localStorage.getItem('admin_api_key');
      
      const response = await fetch(`${baseURL}/master-ai/execute-command/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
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
              console.error('Error parsing SSE data:', parseError);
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

  // Add more endpoints as needed...
};

export default apiService;

