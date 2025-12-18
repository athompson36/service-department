/**
 * Intake Service
 * API functions for customer intake workflow
 */

import apiClient from '../config/api';
import { Job, Customer, ApiResponse } from '../types';

export interface IntakeFormData {
  // Contact info
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  // Job site address
  jobSiteAddressLine1: string;
  jobSiteAddressLine2?: string;
  jobSiteCity: string;
  jobSiteState: string;
  jobSitePostalCode: string;
  jobSiteCountry?: string;
  // Billing info
  billingName: string;
  billingAddressLine1: string;
  billingAddressLine2?: string;
  billingCity: string;
  billingState: string;
  billingPostalCode: string;
  billingCountry?: string;
  billingEmail?: string;
  billingPhone?: string;
  // Optional
  businessCardImageUrl?: string;
  customerId?: string; // If existing customer
  notes?: string;
}

export interface IntakeLinkData {
  token: string;
  link: string;
  smsText: string;
  phoneNumber?: string;
  customerId?: string;
}

export const intakeService = {
  /**
   * Submit intake form
   * Creates customer, billing profile, and job
   */
  async submitIntake(data: IntakeFormData): Promise<{
    job: Job;
    customer: Customer;
    billingProfile: any;
  }> {
    const response = await apiClient.post<ApiResponse<{
      job: Job;
      customer: Customer;
      billingProfile: any;
    }>>('/intake/job', data);
    return response.data.data;
  },

  /**
   * Generate intake link for SMS
   */
  async generateIntakeLink(data?: {
    customerId?: string;
    customerName?: string;
    phoneNumber?: string;
  }): Promise<IntakeLinkData> {
    const response = await apiClient.post<ApiResponse<IntakeLinkData>>(
      '/intake/generate-link',
      data || {}
    );
    return response.data.data;
  },
};










