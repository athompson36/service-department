/**
 * Job Service
 * API functions for job management
 */

import apiClient from '../config/api';
import { Job, ApiResponse } from '../types';

export interface CreateJobData {
  customerId: string;
  billingProfileId?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  jobSiteAddressLine1: string;
  jobSiteAddressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  notes?: string;
}

export interface UpdateJobData {
  status?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  jobSiteAddressLine1?: string;
  jobSiteAddressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  notes?: string;
  scheduledFor?: string;
}

export const jobService = {
  /**
   * Get all jobs
   */
  async getJobs(params?: {
    status?: string;
    customerId?: string;
    limit?: number;
  }): Promise<Job[]> {
    const response = await apiClient.get<ApiResponse<Job[]>>('/jobs', { params });
    return response.data.data;
  },

  /**
   * Get a single job by ID
   */
  async getJob(id: string): Promise<Job> {
    const response = await apiClient.get<ApiResponse<Job>>(`/jobs/${id}`);
    return response.data.data;
  },

  /**
   * Create a new job
   */
  async createJob(data: CreateJobData): Promise<Job> {
    const response = await apiClient.post<ApiResponse<Job>>('/jobs', data);
    return response.data.data;
  },

  /**
   * Update a job
   */
  async updateJob(id: string, data: UpdateJobData): Promise<Job> {
    const response = await apiClient.put<ApiResponse<Job>>(`/jobs/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a job
   */
  async deleteJob(id: string): Promise<void> {
    await apiClient.delete(`/jobs/${id}`);
  },

  /**
   * Update job status
   */
  async updateJobStatus(id: string, status: string): Promise<Job> {
    return this.updateJob(id, { status });
  },
};


