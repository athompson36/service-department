/**
 * Invoice Service
 * API functions for invoice management
 */

import apiClient from '../config/api';
import { Invoice, ApiResponse } from '../types';

export interface GenerateInvoiceData {
  useQuote?: boolean;
  quoteId?: string;
}

export const invoiceService = {
  /**
   * Get all invoices
   */
  async getInvoices(params?: {
    jobId?: string;
    status?: string;
    limit?: number;
  }): Promise<Invoice[]> {
    const response = await apiClient.get<ApiResponse<Invoice[]>>('/invoices', { params });
    return response.data.data;
  },

  /**
   * Get a single invoice by ID
   */
  async getInvoice(id: string): Promise<Invoice> {
    const response = await apiClient.get<ApiResponse<Invoice>>(`/invoices/${id}`);
    return response.data.data;
  },

  /**
   * Generate an invoice for a job
   */
  async generateInvoice(jobId: string, data: GenerateInvoiceData = {}): Promise<Invoice> {
    const response = await apiClient.post<ApiResponse<Invoice>>(
      `/invoices/jobs/${jobId}/generate-invoice`,
      data
    );
    return response.data.data;
  },

  /**
   * Approve an invoice (admin only)
   */
  async approveInvoice(id: string): Promise<Invoice> {
    const response = await apiClient.post<ApiResponse<Invoice>>(`/invoices/${id}/approve`);
    return response.data.data;
  },

  /**
   * Mark invoice as paid
   */
  async markPaid(id: string): Promise<Invoice> {
    const response = await apiClient.post<ApiResponse<Invoice>>(`/invoices/${id}/mark-paid`);
    return response.data.data;
  },

  /**
   * Void an invoice
   */
  async voidInvoice(id: string): Promise<Invoice> {
    const response = await apiClient.post<ApiResponse<Invoice>>(`/invoices/${id}/void`);
    return response.data.data;
  },

  /**
   * Update an invoice (draft only)
   */
  async updateInvoice(id: string, data: {
    notes?: string;
    showLineItems?: boolean;
  }): Promise<Invoice> {
    const response = await apiClient.put<ApiResponse<Invoice>>(`/invoices/${id}`, data);
    return response.data.data;
  },

  /**
   * Get invoice document URL (HTML or PDF)
   * Returns the API URL that can be used to view the document
   */
  async getInvoiceDocument(id: string, format: 'html' | 'pdf' = 'pdf'): Promise<string> {
    // Return the API URL - the WebView will handle authentication via cookies/headers
    const baseURL = apiClient.defaults.baseURL || '';
    const token = apiClient.defaults.headers.common['Authorization'] || 
                  apiClient.defaults.headers.common['x-api-key'] || '';
    
    // Construct URL with auth token as query param or use the base URL
    // The API client should handle auth via headers, so we can use the direct URL
    const url = `${baseURL}/invoices/${id}/document?format=${format}`;
    return url;
  },
};


