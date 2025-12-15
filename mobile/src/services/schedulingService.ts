/**
 * Scheduling Service
 * API functions for job scheduling and calendar integration
 */

import apiClient from '../config/api';
import { Job, ApiResponse } from '../types';

export interface ScheduleJobData {
  scheduledFor: string; // ISO date string
  duration?: number; // minutes
  estimatedTravelTime?: number; // minutes
  syncToCalendar?: boolean;
  calendarId?: string;
  accessToken?: string;
  checkConflicts?: boolean;
}

export interface ConflictCheck {
  hasConflict: boolean;
  conflicts: Array<{
    jobId: string;
    jobNumber?: string;
    scheduledFor: string;
    scheduledDuration?: number;
    conflictType: 'overlap' | 'travel_time' | 'too_close';
    message: string;
  }>;
}

export const schedulingService = {
  /**
   * Schedule a job
   */
  async scheduleJob(jobId: string, data: ScheduleJobData): Promise<{
    data: Job;
    conflictCheck?: ConflictCheck;
    calendarEvent?: any;
  }> {
    const response = await apiClient.post<ApiResponse<Job>>(
      `/jobs/${jobId}/schedule`,
      data
    );
    return {
      data: response.data.data,
      conflictCheck: (response.data as any).conflictCheck,
      calendarEvent: (response.data as any).calendarEvent,
    };
  },

  /**
   * Unschedule a job
   */
  async unscheduleJob(jobId: string, options?: {
    deleteFromCalendar?: boolean;
    calendarId?: string;
    accessToken?: string;
  }): Promise<Job> {
    const response = await apiClient.post<ApiResponse<Job>>(
      `/jobs/${jobId}/unschedule`,
      options || {}
    );
    return response.data.data;
  },

  /**
   * Check for scheduling conflicts
   */
  async checkConflicts(jobId: string, scheduledFor: string, duration: number): Promise<ConflictCheck> {
    const response = await apiClient.get<ApiResponse<ConflictCheck>>(
      `/jobs/${jobId}/conflicts`,
      {
        params: {
          scheduledFor,
          duration,
        },
      }
    );
    return response.data.data;
  },

  /**
   * Get upcoming scheduled jobs
   */
  async getUpcomingJobs(params?: {
    startDate?: string;
    endDate?: string;
    limit?: number;
    days?: number;
  }): Promise<Job[]> {
    const queryParams: any = {};
    if (params?.startDate) {
      queryParams.startDate = params.startDate;
    }
    if (params?.endDate) {
      queryParams.endDate = params.endDate;
    }
    if (params?.days) {
      queryParams.days = params.days;
    }
    if (params?.limit) {
      queryParams.limit = params.limit;
    }
    const response = await apiClient.get<ApiResponse<Job[]>>('/scheduling/upcoming', { params: queryParams });
    return response.data.data;
  },

  /**
   * Sync job to calendar
   */
  async syncToCalendar(jobId: string, calendarId: string, accessToken: string): Promise<any> {
    const response = await apiClient.post<ApiResponse<any>>(
      `/jobs/${jobId}/sync-calendar`,
      { calendarId, accessToken }
    );
    return response.data.data;
  },
};


