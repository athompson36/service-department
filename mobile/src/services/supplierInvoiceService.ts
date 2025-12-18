/**
 * Supplier Invoice Service
 * API functions for managing supplier invoices
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface SupplierInvoice {
  id: string;
  supplierId: string;
  poId?: string;
  invoiceNumber: string;
  amount: number;
  dueDate: string;
  status: 'unpaid' | 'scheduled' | 'paid';
  linkToBankTransactionId?: string;
  quickbooksId?: string;
  quickbooksSyncStatus?: 'pending' | 'synced' | 'error';
  quickbooksSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
  supplier?: {
    id: string;
    name: string;
  };
  po?: {
    id: string;
    poNumber: string;
    job?: {
      id: string;
      jobNumber?: string;
    };
  };
}

export interface CreateSupplierInvoiceData {
  supplierId: string;
  poId?: string;
  invoiceNumber: string;
  amount: number;
  dueDate: string;
}

export interface UpdateSupplierInvoiceData {
  amount?: number;
  dueDate?: string;
  poId?: string;
}

export const supplierInvoiceService = {
  /**
   * Get all supplier invoices (optionally filtered)
   */
  async getSupplierInvoices(params?: {
    supplierId?: string;
    poId?: string;
    status?: string;
    limit?: number;
  }): Promise<SupplierInvoice[]> {
    const response = await apiClient.get<ApiResponse<SupplierInvoice[]>>('/supplier-invoices', { params });
    return response.data.data;
  },

  /**
   * Get a single supplier invoice by ID
   */
  async getSupplierInvoice(id: string): Promise<SupplierInvoice> {
    const response = await apiClient.get<ApiResponse<SupplierInvoice>>(`/supplier-invoices/${id}`);
    return response.data.data;
  },

  /**
   * Create a new supplier invoice
   */
  async createSupplierInvoice(data: CreateSupplierInvoiceData): Promise<SupplierInvoice> {
    const response = await apiClient.post<ApiResponse<SupplierInvoice>>('/supplier-invoices', data);
    return response.data.data;
  },

  /**
   * Update a supplier invoice (only if unpaid)
   */
  async updateSupplierInvoice(id: string, data: UpdateSupplierInvoiceData): Promise<SupplierInvoice> {
    const response = await apiClient.put<ApiResponse<SupplierInvoice>>(`/supplier-invoices/${id}`, data);
    return response.data.data;
  },

  /**
   * Schedule a supplier invoice for payment
   */
  async scheduleSupplierInvoice(id: string): Promise<SupplierInvoice> {
    const response = await apiClient.post<ApiResponse<SupplierInvoice>>(`/supplier-invoices/${id}/schedule`);
    return response.data.data;
  },

  /**
   * Mark supplier invoice as paid
   */
  async markSupplierInvoicePaid(id: string): Promise<SupplierInvoice> {
    const response = await apiClient.post<ApiResponse<SupplierInvoice>>(`/supplier-invoices/${id}/mark-paid`);
    return response.data.data;
  },

  /**
   * Delete a supplier invoice (only if unpaid)
   */
  async deleteSupplierInvoice(id: string): Promise<void> {
    await apiClient.delete(`/supplier-invoices/${id}`);
  },
};









