/**
 * Parts Service
 * API functions for parts management
 */

import apiClient from '../config/api';
import { Part, ApiResponse } from '../types';

export const partsService = {
  /**
   * Get all parts
   */
  async getParts(params?: {
    category?: string;
    search?: string;
    isCommon?: boolean;
    isTruckStock?: boolean;
  }): Promise<Part[]> {
    const response = await apiClient.get<ApiResponse<Part[]>>('/parts', { params });
    return response.data.data;
  },

  /**
   * Get a single part by ID
   */
  async getPart(id: string): Promise<Part> {
    const response = await apiClient.get<ApiResponse<Part>>(`/parts/${id}`);
    return response.data.data;
  },

  /**
   * Get part categories
   */
  async getCategories(): Promise<string[]> {
    const response = await apiClient.get<ApiResponse<string[]>>('/parts/categories');
    return response.data.data;
  },

  /**
   * Get most used parts
   */
  async getMostUsed(limit: number = 10): Promise<Part[]> {
    const response = await apiClient.get<ApiResponse<Part[]>>('/parts/most-used', {
      params: { limit },
    });
    return response.data.data;
  },

  /**
   * Create a new part
   */
  async createPart(data: {
    name: string;
    category: string;
    partNumber?: string;
    description?: string;
    defaultUnit?: string;
    isCommon?: boolean;
    isTruckStock?: boolean;
  }): Promise<Part> {
    const response = await apiClient.post<ApiResponse<Part>>('/parts', data);
    return response.data.data;
  },
};


