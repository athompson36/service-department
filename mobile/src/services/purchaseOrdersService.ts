/**
 * Purchase Orders Service
 * API functions for managing purchase orders
 */

import apiClient from '../config/api';
import { PurchaseOrder, ApiResponse } from '../types';

export interface CreatePurchaseOrderData {
  supplierId: string;
  jobId?: string;
  expectedAt?: string;
  lineItems?: Array<{
    partId: string;
    quantity: number;
    unitCost?: number;
    notes?: string;
  }>;
}

export interface PurchaseOrderLineItem {
  partId: string;
  quantity: number;
  unitCost?: number;
  notes?: string;
}

export const purchaseOrdersService = {
  /**
   * Get all purchase orders
   */
  async getPurchaseOrders(params?: {
    supplierId?: string;
    jobId?: string;
    status?: string;
    limit?: number;
  }): Promise<PurchaseOrder[]> {
    const response = await apiClient.get<ApiResponse<PurchaseOrder[]>>('/purchase-orders', { params });
    return response.data.data;
  },

  /**
   * Get a single purchase order by ID
   */
  async getPurchaseOrder(id: string): Promise<PurchaseOrder> {
    const response = await apiClient.get<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}`);
    return response.data.data;
  },

  /**
   * Create a new purchase order
   */
  async createPurchaseOrder(data: CreatePurchaseOrderData): Promise<PurchaseOrder> {
    const response = await apiClient.post<ApiResponse<PurchaseOrder>>('/purchase-orders', data);
    return response.data.data;
  },

  /**
   * Update a purchase order
   */
  async updatePurchaseOrder(id: string, data: Partial<CreatePurchaseOrderData>): Promise<PurchaseOrder> {
    const response = await apiClient.put<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}`, data);
    return response.data.data;
  },

  /**
   * Issue a purchase order
   */
  async issuePurchaseOrder(id: string): Promise<PurchaseOrder> {
    const response = await apiClient.post<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}/issue`);
    return response.data.data;
  },

  /**
   * Mark purchase order as received
   */
  async receivePurchaseOrder(id: string): Promise<PurchaseOrder> {
    const response = await apiClient.post<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}/receive`);
    return response.data.data;
  },

  /**
   * Cancel a purchase order
   */
  async cancelPurchaseOrder(id: string): Promise<PurchaseOrder> {
    const response = await apiClient.post<ApiResponse<PurchaseOrder>>(`/purchase-orders/${id}/cancel`);
    return response.data.data;
  },

  /**
   * Delete a purchase order (only if draft)
   */
  async deletePurchaseOrder(id: string): Promise<void> {
    await apiClient.delete(`/purchase-orders/${id}`);
  },

  /**
   * Get materials linked to a purchase order
   */
  async getPurchaseOrderMaterials(id: string): Promise<any[]> {
    const response = await apiClient.get<ApiResponse<any[]>>(`/purchase-orders/${id}/materials`);
    return response.data.data;
  },
};









