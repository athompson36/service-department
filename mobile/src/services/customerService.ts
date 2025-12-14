/**
 * Customer Service
 * API functions for customer management
 */

import apiClient from '../config/api';
import { Customer, ApiResponse } from '../types';

export interface CreateCustomerData {
  name: string;
  phone?: string;
  primaryEmail?: string;
  notes?: string;
}

export const customerService = {
  /**
   * Get all customers
   */
  async getCustomers(): Promise<Customer[]> {
    const response = await apiClient.get<ApiResponse<Customer[]>>('/customers');
    return response.data.data;
  },

  /**
   * Get a single customer by ID
   */
  async getCustomer(id: string): Promise<Customer> {
    const response = await apiClient.get<ApiResponse<Customer>>(`/customers/${id}`);
    return response.data.data;
  },

  /**
   * Create a new customer
   */
  async createCustomer(data: CreateCustomerData): Promise<Customer> {
    const response = await apiClient.post<ApiResponse<Customer>>('/customers', data);
    return response.data.data;
  },

  /**
   * Update a customer
   */
  async updateCustomer(id: string, data: Partial<CreateCustomerData>): Promise<Customer> {
    const response = await apiClient.put<ApiResponse<Customer>>(`/customers/${id}`, data);
    return response.data.data;
  },
};


