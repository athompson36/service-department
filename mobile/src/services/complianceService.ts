/**
 * Compliance Service
 * API functions for compliance item management
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface ComplianceItem {
  id: string;
  type: string;
  entityName: string;
  identifier: string;
  expiresOn: string;
  reminderDaysBefore: any;
  attachmentsJson?: any;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComplianceReminder {
  item: ComplianceItem;
  daysUntilExpiry: number;
  reminderLevel: 'critical' | 'warning' | 'info';
  nextReminderDate: string | null;
}

export interface UpcomingComplianceResponse {
  data: ComplianceReminder[];
  summary: {
    count: number;
    critical: number;
    warning: number;
    info: number;
  };
}

export interface CreateComplianceItemData {
  type: string;
  entityName: string;
  identifier: string;
  expiresOn: string;
  reminderDaysBefore?: number[];
  attachmentsJson?: any;
  notes?: string;
}

export interface UpdateComplianceItemData {
  type?: string;
  entityName?: string;
  identifier?: string;
  expiresOn?: string;
  reminderDaysBefore?: number[];
  attachmentsJson?: any;
  notes?: string;
}

export const complianceService = {
  /**
   * Get all compliance items
   */
  async getComplianceItems(params?: {
    type?: string;
    includeExpired?: boolean;
  }): Promise<ComplianceItem[]> {
    const response = await apiClient.get<ApiResponse<ComplianceItem[]>>('/compliance', { params });
    return response.data.data;
  },

  /**
   * Get upcoming compliance items with reminders
   */
  async getUpcomingComplianceItems(params?: {
    daysAhead?: number;
    reminderDays?: number[];
  }): Promise<UpcomingComplianceResponse> {
    try {
      const queryParams: any = {};
      if (params?.daysAhead) queryParams.daysAhead = params.daysAhead;
      if (params?.reminderDays) queryParams.reminderDays = JSON.stringify(params.reminderDays);
      
      const response = await apiClient.get<ApiResponse<UpcomingComplianceResponse>>('/compliance/upcoming', {
        params: queryParams,
      });
      
      // Handle both response formats: { data: {...} } or { success: true, data: {...} }
      const data = response.data?.data || response.data;
      
      // Ensure response has the expected structure
      if (!data || !Array.isArray(data.data || data)) {
        console.warn('Invalid response from complianceService.getUpcomingComplianceItems:', data);
        return {
          data: [],
          summary: { count: 0, critical: 0, warning: 0, info: 0 },
        };
      }
      
      // Handle both formats: { data: [...], summary: {...} } or just array
      if (Array.isArray(data)) {
        return {
          data: data as ComplianceReminder[],
          summary: {
            count: data.length,
            critical: data.filter((r: ComplianceReminder) => r.reminderLevel === 'critical').length,
            warning: data.filter((r: ComplianceReminder) => r.reminderLevel === 'warning').length,
            info: data.filter((r: ComplianceReminder) => r.reminderLevel === 'info').length,
          },
        };
      }
      
      return data as UpcomingComplianceResponse;
    } catch (error: any) {
      console.error('Error fetching upcoming compliance items:', error);
      // Return empty response instead of throwing to prevent app crash
      return {
        data: [],
        summary: { count: 0, critical: 0, warning: 0, info: 0 },
      };
    }
  },

  /**
   * Get compliance reminders
   */
  async getComplianceReminders(params?: {
    reminderDays?: number[];
  }): Promise<{
    data: ComplianceReminder[];
    summary: {
      total: number;
      critical: number;
      warning: number;
      info: number;
    };
  }> {
    const queryParams: any = {};
    if (params?.reminderDays) queryParams.reminderDays = JSON.stringify(params.reminderDays);
    
    const response = await apiClient.get<ApiResponse<any>>('/compliance/reminders', {
      params: queryParams,
    });
    return response.data.data;
  },

  /**
   * Get compliance item types
   */
  async getComplianceTypes(): Promise<string[]> {
    const response = await apiClient.get<ApiResponse<string[]>>('/compliance/types');
    return response.data.data;
  },

  /**
   * Get compliance items by type
   */
  async getComplianceItemsByType(type: string): Promise<ComplianceItem[]> {
    const response = await apiClient.get<ApiResponse<ComplianceItem[]>>(`/compliance/type/${type}`);
    return response.data.data;
  },

  /**
   * Get a single compliance item by ID
   */
  async getComplianceItem(id: string): Promise<ComplianceItem> {
    const response = await apiClient.get<ApiResponse<ComplianceItem>>(`/compliance/${id}`);
    return response.data.data;
  },

  /**
   * Create a new compliance item
   */
  async createComplianceItem(data: CreateComplianceItemData): Promise<ComplianceItem> {
    const response = await apiClient.post<ApiResponse<ComplianceItem>>('/compliance', data);
    return response.data.data;
  },

  /**
   * Update a compliance item
   */
  async updateComplianceItem(id: string, data: UpdateComplianceItemData): Promise<ComplianceItem> {
    const response = await apiClient.put<ApiResponse<ComplianceItem>>(`/compliance/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a compliance item
   */
  async deleteComplianceItem(id: string): Promise<void> {
    await apiClient.delete(`/compliance/${id}`);
  },

  /**
   * Add attachment to compliance item
   */
  async addAttachment(
    itemId: string,
    attachment: {
      url: string;
      filename: string;
      mimeType?: string;
      uploadedAt?: string;
    }
  ): Promise<ComplianceItem> {
    const response = await apiClient.post<ApiResponse<ComplianceItem>>(
      `/compliance/${itemId}/attachments`,
      attachment
    );
    return response.data.data;
  },

  /**
   * Remove attachment from compliance item
   */
  async removeAttachment(itemId: string, attachmentId: string): Promise<ComplianceItem> {
    const response = await apiClient.delete<ApiResponse<ComplianceItem>>(
      `/compliance/${itemId}/attachments/${attachmentId}`
    );
    return response.data.data;
  },
};

