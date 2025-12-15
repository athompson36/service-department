/**
 * Quote Service
 * API functions for quote management
 */

import apiClient from '../config/api';
import { Quote, ApiResponse } from '../types';

export interface GenerateQuoteData {
  useAI?: boolean;
  photoUrls?: string[];
  quoteConfig?: {
    materialMarkupPercent?: number;
    laborRate?: number;
    serviceFee?: number;
    minimumCharge?: number;
    taxRate?: number;
  };
}

export const quoteService = {
  /**
   * Get all quotes
   */
  async getQuotes(params?: {
    jobId?: string;
    status?: string;
    limit?: number;
  }): Promise<Quote[]> {
    const response = await apiClient.get<ApiResponse<Quote[]>>('/quotes', { params });
    return response.data.data;
  },

  /**
   * Get a single quote by ID
   */
  async getQuote(id: string): Promise<Quote> {
    const response = await apiClient.get<ApiResponse<Quote>>(`/quotes/${id}`);
    return response.data.data;
  },

  /**
   * Generate a quote for a job
   */
  async generateQuote(jobId: string, data: GenerateQuoteData): Promise<Quote> {
    const response = await apiClient.post<ApiResponse<Quote>>(
      `/quotes/jobs/${jobId}/generate-quote`,
      data
    );
    return response.data.data;
  },

  /**
   * Approve a quote (admin only)
   */
  async approveQuote(id: string): Promise<Quote> {
    const response = await apiClient.post<ApiResponse<Quote>>(`/quotes/${id}/approve`);
    return response.data.data;
  },

  /**
   * Send a quote
   */
  async sendQuote(id: string): Promise<Quote> {
    const response = await apiClient.post<ApiResponse<Quote>>(`/quotes/${id}/send`);
    return response.data.data;
  },

  /**
   * Accept a quote
   */
  async acceptQuote(id: string): Promise<Quote> {
    const response = await apiClient.post<ApiResponse<Quote>>(`/quotes/${id}/accept`);
    return response.data.data;
  },

  /**
   * Reject a quote
   */
  async rejectQuote(id: string): Promise<Quote> {
    const response = await apiClient.post<ApiResponse<Quote>>(`/quotes/${id}/reject`);
    return response.data.data;
  },

  /**
   * Update a quote (draft only)
   */
  async updateQuote(id: string, data: {
    notes?: string;
    expiresAt?: string | null;
    showLineItems?: boolean;
  }): Promise<Quote> {
    const response = await apiClient.put<ApiResponse<Quote>>(`/quotes/${id}`, data);
    return response.data.data;
  },

  /**
   * Get quote document (HTML or PDF)
   */
  async getQuoteDocument(id: string, format: 'html' | 'pdf' = 'pdf'): Promise<string> {
    const response = await apiClient.get(`/quotes/${id}/document`, {
      params: { format },
      responseType: 'text',
    });
    return response.data;
  },
};


