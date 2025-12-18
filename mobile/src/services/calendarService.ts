/**
 * Calendar Service
 * Self-hosted calendar API functions
 * All data from backend database - no external dependencies
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface CalendarEvent {
  id: string;
  jobId: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  status: 'scheduled' | 'working' | 'complete' | 'cancelled';
  jobNumber?: string;
  customerName?: string;
  contactPhone?: string;
  duration?: number;
  travelTime?: number;
}

export interface CalendarDay {
  date: string;
  events: CalendarEvent[];
  totalJobs: number;
  totalDuration: number;
}

export interface CalendarWeek {
  startDate: string;
  endDate: string;
  days: CalendarDay[];
  totalJobs: number;
}

export interface CalendarMonth {
  year: number;
  month: number;
  weeks: CalendarWeek[];
  totalJobs: number;
}

export interface TimeSlot {
  start: string;
  end: string;
  available: boolean;
}

export interface CalendarStats {
  totalJobs: number;
  totalHours: number;
  jobsByStatus: Record<string, number>;
  jobsByDay: Array<{ date: string; count: number }>;
}

export const calendarService = {
  /**
   * Get calendar events for a date range
   */
  async getEvents(params: {
    startDate: string;
    endDate: string;
    status?: string[];
    includeCancelled?: boolean;
  }): Promise<CalendarEvent[]> {
    const response = await apiClient.get<ApiResponse<CalendarEvent[]>>('/calendar/events', {
      params: {
        ...params,
        status: params.status?.join(','),
        includeCancelled: params.includeCancelled ? 'true' : 'false',
      },
    });
    return response.data.data;
  },

  /**
   * Get calendar view for a specific day
   */
  async getDay(date?: string): Promise<CalendarDay> {
    const response = await apiClient.get<ApiResponse<CalendarDay>>('/calendar/day', {
      params: date ? { date } : undefined,
    });
    return response.data.data;
  },

  /**
   * Get calendar view for a week
   */
  async getWeek(startDate?: string): Promise<CalendarWeek> {
    const response = await apiClient.get<ApiResponse<CalendarWeek>>('/calendar/week', {
      params: startDate ? { startDate } : undefined,
    });
    return response.data.data;
  },

  /**
   * Get calendar view for a month
   */
  async getMonth(year?: number, month?: number): Promise<CalendarMonth> {
    const response = await apiClient.get<ApiResponse<CalendarMonth>>('/calendar/month', {
      params: {
        year: year?.toString(),
        month: month?.toString(),
      },
    });
    return response.data.data;
  },

  /**
   * Get available time slots for a date
   */
  async getAvailableSlots(params: {
    date: string;
    duration?: number;
    bufferMinutes?: number;
  }): Promise<TimeSlot[]> {
    const response = await apiClient.get<ApiResponse<TimeSlot[]>>('/calendar/available-slots', {
      params,
    });
    return response.data.data;
  },

  /**
   * Get calendar statistics
   */
  async getStats(params: {
    startDate: string;
    endDate: string;
  }): Promise<CalendarStats> {
    const response = await apiClient.get<ApiResponse<CalendarStats>>('/calendar/stats', {
      params,
    });
    return response.data.data;
  },
};









