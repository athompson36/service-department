/**
 * Job Service
 * API functions for job management
 * All data is stored locally first, then synced to server
 */

import apiClient from '../config/api';
import { Job, ApiResponse } from '../types';
import { localStorageService } from './localStorageService';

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
   * Loads from local storage first, then syncs with server
   */
  async getJobs(params?: {
    status?: string;
    customerId?: string;
    limit?: number;
  }): Promise<Job[]> {
    try {
      // Try to fetch from server
      const response = await apiClient.get<ApiResponse<Job[]>>('/jobs', { params });
      const jobs = response.data.data;
      
      // Save to local storage
      await localStorageService.saveJobs(jobs);
      
      return jobs;
    } catch (error: any) {
      // If server is unavailable, return cached data
      console.warn('Failed to fetch jobs from server, using cached data:', error);
      const cachedJobs = await localStorageService.getJobs();
      
      // Filter cached data if params provided
      if (params?.status) {
        return cachedJobs.filter(job => job.status === params.status);
      }
      if (params?.customerId) {
        return cachedJobs.filter(job => job.customerId === params.customerId);
      }
      
      return cachedJobs;
    }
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
   * Saves locally first, then syncs to server
   */
  async createJob(data: CreateJobData): Promise<Job> {
    try {
      const response = await apiClient.post<ApiResponse<Job>>('/jobs', data);
      const job = response.data.data;
      
      // Update local storage
      const jobs = await localStorageService.getJobs();
      jobs.push(job);
      await localStorageService.saveJobs(jobs);
      
      return job;
    } catch (error: any) {
      // If server is unavailable, create a temporary local job
      console.warn('Failed to create job on server, saving locally:', error);
      const tempJob: Job = {
        id: `temp_${Date.now()}`,
        jobNumber: null,
        customerId: data.customerId,
        status: 'lead',
        ...data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      
      // Save to local storage
      const jobs = await localStorageService.getJobs();
      jobs.push(tempJob);
      await localStorageService.saveJobs(jobs);
      
      // Add to sync queue
      await localStorageService.addToSyncQueue({
        type: 'create',
        entity: 'job',
        id: tempJob.id,
        data: data,
        timestamp: new Date().toISOString(),
      });
      
      return tempJob;
    }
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


