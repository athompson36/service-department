/**
 * Payment Service
 * API functions for payment scheduling and cash flow
 */

import apiClient from '../config/api';
import { ApiResponse, SupplierInvoice } from '../types';

export interface ScheduledPayment extends SupplierInvoice {
  supplier?: {
    id: string;
    name: string;
    contactEmail?: string;
    contactPhone?: string;
  };
  po?: {
    id: string;
    poNumber: string;
    job?: {
      id: string;
      jobNumber?: string;
      customer?: {
        id: string;
        name: string;
      };
    };
  };
}

export interface ScheduledPaymentsResponse {
  data: ScheduledPayment[];
  summary: {
    count: number;
    totalAmount: number;
  };
}

export interface CashFlowData {
  incoming: {
    total: number;
    byDate: Array<{ date: string; amount: number }>;
  };
  outgoing: {
    total: number;
    byDate: Array<{ date: string; amount: number }>;
  };
  net: number;
  projections: Array<{ date: string; net: number }>;
}

export const paymentService = {
  /**
   * Get all scheduled supplier payments
   */
  async getScheduledPayments(params?: {
    limit?: number;
    dueBefore?: string;
  }): Promise<ScheduledPaymentsResponse> {
    const response = await apiClient.get<ApiResponse<ScheduledPaymentsResponse>>('/payments/supplier/scheduled', {
      params,
    });
    return response.data.data;
  },

  /**
   * Unschedule a supplier invoice (move back to unpaid)
   */
  async unschedulePayment(invoiceId: string): Promise<SupplierInvoice> {
    const response = await apiClient.post<ApiResponse<SupplierInvoice>>(
      `/payments/supplier/${invoiceId}/unschedule`
    );
    return response.data.data;
  },

  /**
   * Get cash flow data and projections
   */
  async getCashFlow(params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<CashFlowData> {
    const response = await apiClient.get<ApiResponse<CashFlowData>>('/payments/cash-flow', { params });
    return response.data.data;
  },

  /**
   * Get supplier invoices for a specific job
   */
  async getJobSupplierInvoices(jobId: string): Promise<{
    data: SupplierInvoice[];
    summary: {
      count: number;
      totalAmount: number;
      unpaidAmount: number;
    };
  }> {
    const response = await apiClient.get<ApiResponse<any>>(`/payments/supplier/by-job/${jobId}`);
    return response.data.data;
  },
};









