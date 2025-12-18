/**
 * Suppliers Service
 * API functions for supplier management
 */

import apiClient from '../config/api';
import { Supplier, ApiResponse } from '../types';

export interface CreateSupplierData {
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export const suppliersService = {
  /**
   * Get all suppliers
   */
  async getSuppliers(): Promise<Supplier[]> {
    const response = await apiClient.get<ApiResponse<Supplier[]>>('/suppliers');
    return response.data.data;
  },

  /**
   * Get a single supplier by ID
   */
  async getSupplier(id: string): Promise<Supplier> {
    const response = await apiClient.get<ApiResponse<Supplier>>(`/suppliers/${id}`);
    return response.data.data;
  },
};










