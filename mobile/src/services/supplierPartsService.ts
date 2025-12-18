/**
 * Supplier Parts Service
 * API functions for managing supplier parts (distributor catalog)
 */

import apiClient from '../config/api';
import { SupplierPart, ApiResponse } from '../types';

export interface CreateSupplierPartData {
  partId: string;
  supplierId: string;
  supplierSku: string;
  supplierDescription?: string;
  lastCost?: number;
  pricingJson?: any;
  isActive?: boolean;
}

export interface UpdateSupplierPartData {
  supplierSku?: string;
  supplierDescription?: string;
  lastCost?: number;
  lastCostUpdatedAt?: string;
  pricingJson?: any;
  isActive?: boolean;
}

export const supplierPartsService = {
  /**
   * Get all supplier parts with optional filtering
   */
  async getSupplierParts(params?: {
    supplierId?: string;
    partId?: string;
    search?: string;
  }): Promise<SupplierPart[]> {
    const response = await apiClient.get<ApiResponse<SupplierPart[]>>('/supplier-parts', { params });
    return response.data.data;
  },

  /**
   * Get a single supplier part by ID
   */
  async getSupplierPart(id: string): Promise<SupplierPart> {
    const response = await apiClient.get<ApiResponse<SupplierPart>>(`/supplier-parts/${id}`);
    return response.data.data;
  },

  /**
   * Create a new supplier part relationship
   */
  async createSupplierPart(data: CreateSupplierPartData): Promise<SupplierPart> {
    const response = await apiClient.post<ApiResponse<SupplierPart>>('/supplier-parts', data);
    return response.data.data;
  },

  /**
   * Update a supplier part
   */
  async updateSupplierPart(id: string, data: UpdateSupplierPartData): Promise<SupplierPart> {
    const response = await apiClient.put<ApiResponse<SupplierPart>>(`/supplier-parts/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a supplier part relationship
   */
  async deleteSupplierPart(id: string): Promise<void> {
    await apiClient.delete(`/supplier-parts/${id}`);
  },
};









