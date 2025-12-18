/**
 * Billing Profile Service
 * API functions for managing billing profiles
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface BillingProfile {
  id: string;
  customerId: string;
  label?: string;
  billingName: string;
  billingAddressLine1: string;
  billingAddressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  billingEmail?: string;
  billingPhone?: string;
  businessCardImageUrl?: string;
  ocrJson?: any;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  customer?: {
    id: string;
    name: string;
  };
}

export interface CreateBillingProfileData {
  label?: string;
  billingName: string;
  billingAddressLine1: string;
  billingAddressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  billingEmail?: string;
  billingPhone?: string;
  isDefault?: boolean;
}

export interface UpdateBillingProfileData extends Partial<CreateBillingProfileData> {}

export const billingProfileService = {
  /**
   * Get all billing profiles (optionally filtered by customerId)
   */
  async getBillingProfiles(customerId?: string): Promise<BillingProfile[]> {
    const params = customerId ? { customerId } : {};
    const response = await apiClient.get<ApiResponse<BillingProfile[]>>('/billing-profiles', { params });
    return response.data.data;
  },

  /**
   * Get billing profiles for a specific customer
   */
  async getCustomerBillingProfiles(customerId: string): Promise<BillingProfile[]> {
    const response = await apiClient.get<ApiResponse<BillingProfile[]>>(`/customers/${customerId}/billing-profiles`);
    return response.data.data;
  },

  /**
   * Get a single billing profile by ID
   */
  async getBillingProfile(id: string): Promise<BillingProfile> {
    const response = await apiClient.get<ApiResponse<BillingProfile>>(`/billing-profiles/${id}`);
    return response.data.data;
  },

  /**
   * Create a new billing profile for a customer
   */
  async createBillingProfile(customerId: string, data: CreateBillingProfileData): Promise<BillingProfile> {
    const response = await apiClient.post<ApiResponse<BillingProfile>>(
      `/customers/${customerId}/billing-profiles`,
      data
    );
    return response.data.data;
  },

  /**
   * Update a billing profile
   */
  async updateBillingProfile(id: string, data: UpdateBillingProfileData): Promise<BillingProfile> {
    const response = await apiClient.put<ApiResponse<BillingProfile>>(`/billing-profiles/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a billing profile
   */
  async deleteBillingProfile(id: string): Promise<void> {
    await apiClient.delete(`/billing-profiles/${id}`);
  },
};









