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
   * Get invoice document (HTML or PDF)
   */
  async getInvoiceDocument(id: string, format: 'html' | 'pdf' = 'pdf'): Promise<string> {
    const response = await apiClient.get(`/invoices/${id}/document`, {
      params: { format },
      responseType: 'text',
    });
    return response.data;
  },
};


