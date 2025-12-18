/**
 * Email Service
 * Handles email draft creation, approval, and sending
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface Email {
  id: string;
  to: string;
  toName?: string;
  from: string;
  fromName?: string;
  subject: string;
  bodyHtml?: string;
  bodyText?: string;
  templateType?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'failed' | 'bounced';
  requiresApproval: boolean;
  relatedQuoteId?: string;
  relatedInvoiceId?: string;
  relatedJobId?: string;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  approvedAt?: string;
}

export interface CreateQuoteEmailDraftData {
  to?: string;
  toName?: string;
  from?: string;
  fromName?: string;
  includeDocument?: boolean;
  documentFormat?: 'pdf' | 'html';
  companyInfo?: any;
}

export interface CreateInvoiceEmailDraftData {
  to?: string;
  toName?: string;
  from?: string;
  fromName?: string;
  includeDocument?: boolean;
  documentFormat?: 'pdf' | 'html';
  companyInfo?: any;
}

export const emailService = {
  /**
   * Create email draft for a quote
   */
  async createQuoteEmailDraft(quoteId: string, data?: CreateQuoteEmailDraftData): Promise<Email> {
    const response = await apiClient.post<ApiResponse<Email>>(
      `/emails/draft/quote/${quoteId}`,
      data || {}
    );
    return response.data.data;
  },

  /**
   * Create email draft for an invoice
   */
  async createInvoiceEmailDraft(invoiceId: string, data?: CreateInvoiceEmailDraftData): Promise<Email> {
    const response = await apiClient.post<ApiResponse<Email>>(
      `/emails/draft/invoice/${invoiceId}`,
      data || {}
    );
    return response.data.data;
  },

  /**
   * Get email by ID
   */
  async getEmail(emailId: string): Promise<Email> {
    const response = await apiClient.get<ApiResponse<Email>>(`/emails/${emailId}`);
    return response.data.data;
  },

  /**
   * Update email draft
   */
  async updateEmail(emailId: string, data: {
    to?: string;
    toName?: string;
    from?: string;
    fromName?: string;
    subject?: string;
    bodyHtml?: string;
    bodyText?: string;
  }): Promise<Email> {
    const response = await apiClient.put<ApiResponse<Email>>(`/emails/${emailId}`, data);
    return response.data.data;
  },

  /**
   * Approve email (admin only)
   */
  async approveEmail(emailId: string, approvedBy: string): Promise<Email> {
    const response = await apiClient.post<ApiResponse<Email>>(`/emails/${emailId}/approve`, {
      approvedBy,
    });
    return response.data.data;
  },

  /**
   * Send email
   */
  async sendEmail(emailId: string, skipApproval?: boolean): Promise<{ success: boolean; externalId?: string; error?: string }> {
    const response = await apiClient.post<ApiResponse<{ success: boolean; externalId?: string; error?: string }>>(
      `/emails/${emailId}/send`,
      { skipApproval }
    );
    return response.data.data;
  },

  /**
   * Get emails by filters
   */
  async getEmails(filters?: {
    status?: string;
    templateType?: string;
    relatedJobId?: string;
    relatedQuoteId?: string;
    relatedInvoiceId?: string;
  }): Promise<Email[]> {
    const response = await apiClient.get<ApiResponse<Email[]>>('/emails', { params: filters });
    return response.data.data;
  },
};









