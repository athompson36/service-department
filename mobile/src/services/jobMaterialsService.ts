/**
 * Job Materials Service
 * API functions for managing materials on jobs
 */

import apiClient from '../config/api';
import { JobMaterial, ApiResponse } from '../types';

export interface AddMaterialData {
  partId: string;
  quantity: number;
  unit?: string;
  source: 'TRUCK_STOCK' | 'PURCHASE_ORDER' | 'OTHER';
  purchaseOrderId?: string;
  notes?: string;
}

export const jobMaterialsService = {
  /**
   * Get all materials for a job
   */
  async getJobMaterials(jobId: string): Promise<{
    data: JobMaterial[];
    summary: {
      total: number;
      sourceBreakdown: {
        truckStock: number;
        purchaseOrder: number;
        other: number;
      };
    };
  }> {
    const response = await apiClient.get<ApiResponse<JobMaterial[]>>(`/jobs/${jobId}/materials`);
    return {
      data: response.data.data,
      summary: (response.data as any).summary,
    };
  },

  /**
   * Add material to a job
   */
  async addMaterial(jobId: string, data: AddMaterialData): Promise<JobMaterial> {
    // Backend expects { materials: [...] } format
    const response = await apiClient.post<ApiResponse<JobMaterial[]>>(
      `/jobs/${jobId}/materials`,
      { materials: [data] }
    );
    // Return the first material from the array
    return response.data.data[0];
  },
};


