/**
 * Customer Service
 * API functions for customer management
 * All data is stored locally first, then synced to server
 */

import apiClient from '../config/api';
import { Customer, ApiResponse } from '../types';
import { localStorageService } from './localStorageService';

export interface CreateCustomerData {
  name: string;
  phone?: string;
  primaryEmail?: string;
  notes?: string;
}

export const customerService = {
  /**
   * Get all customers
   * Loads from local storage first, then syncs with server
   */
  async getCustomers(): Promise<Customer[]> {
    try {
      // Try to fetch from server
      const response = await apiClient.get<ApiResponse<Customer[]>>('/customers');
      const customers = response.data.data;
      
      // Save to local storage
      await localStorageService.saveCustomers(customers);
      
      return customers;
    } catch (error: any) {
      // If server is unavailable, return cached data
      console.warn('Failed to fetch customers from server, using cached data:', error);
      return await localStorageService.getCustomers();
    }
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
   * Saves locally first, then syncs to server
   */
  async createCustomer(data: CreateCustomerData): Promise<Customer> {
    try {
      const response = await apiClient.post<ApiResponse<Customer>>('/customers', data);
      const customer = response.data.data;
      
      // Update local storage
      const customers = await localStorageService.getCustomers();
      customers.push(customer);
      await localStorageService.saveCustomers(customers);
      
      return customer;
    } catch (error: any) {
      // If server is unavailable, create a temporary local customer
      console.warn('Failed to create customer on server, saving locally:', error);
      const tempCustomer: Customer = {
        id: `temp_${Date.now()}`,
        ...data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      
      // Save to local storage
      const customers = await localStorageService.getCustomers();
      customers.push(tempCustomer);
      await localStorageService.saveCustomers(customers);
      
      // Add to sync queue
      await localStorageService.addToSyncQueue({
        type: 'create',
        entity: 'customer',
        id: tempCustomer.id,
        data: data,
        timestamp: new Date().toISOString(),
      });
      
      return tempCustomer;
    }
  },

  /**
   * Update a customer
   */
  async updateCustomer(id: string, data: Partial<CreateCustomerData>): Promise<Customer> {
    const response = await apiClient.put<ApiResponse<Customer>>(`/customers/${id}`, data);
    return response.data.data;
  },
};


