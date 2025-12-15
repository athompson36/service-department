/**
 * Employee Service
 * API functions for managing employees, time cards, licenses, and job assignments
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface Employee {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'admin' | 'staff';
  employeeId?: string;
  hireDate?: string;
  terminationDate?: string;
  hourlyRate?: number;
  salary?: number;
  payType?: 'hourly' | 'salary';
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  apiKey?: {
    id: string;
    name: string;
    lastUsedAt?: string;
    isActive: boolean;
  };
  licenses?: EmployeeLicense[];
  _count?: {
    timeCards: number;
    jobAssignments: number;
  };
}

export interface EmployeeLicense {
  id: string;
  userId: string;
  licenseType: string;
  licenseNumber: string;
  issuingState?: string;
  issueDate?: string;
  expirationDate: string;
  isActive: boolean;
  documentUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimeCard {
  id: string;
  userId: string;
  jobId?: string;
  clockInAt: string;
  clockOutAt?: string;
  breakMinutes: number;
  totalMinutes?: number;
  hourlyRate?: number;
  notes?: string;
  isApproved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
  job?: {
    id: string;
    jobNumber?: string;
    customer?: {
      name: string;
    };
  };
}

export interface JobAssignment {
  id: string;
  jobId: string;
  userId: string;
  assignedAt: string;
  assignedBy?: string;
  role?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  job?: {
    id: string;
    jobNumber?: string;
    status: string;
    customer?: {
      id: string;
      name: string;
    };
  };
}

export interface CreateEmployeeData {
  email: string;
  name: string;
  phone?: string;
  role?: 'admin' | 'staff';
  employeeId?: string;
  hireDate?: string;
  hourlyRate?: number;
  salary?: number;
  payType?: 'hourly' | 'salary';
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface CreateLicenseData {
  licenseType: string;
  licenseNumber: string;
  issuingState?: string;
  issueDate?: string;
  expirationDate: string;
  documentUrl?: string;
  notes?: string;
}

export const employeeService = {
  /**
   * Get all employees
   */
  async getEmployees(params?: {
    includeInactive?: boolean;
    search?: string;
  }): Promise<Employee[]> {
    const response = await apiClient.get<ApiResponse<Employee[]>>('/employees', { params });
    return response.data.data;
  },

  /**
   * Get a single employee by ID
   */
  async getEmployee(id: string): Promise<Employee> {
    const response = await apiClient.get<ApiResponse<Employee>>(`/employees/${id}`);
    return response.data.data;
  },

  /**
   * Create a new employee
   */
  async createEmployee(data: CreateEmployeeData): Promise<Employee & { apiKey?: string }> {
    const response = await apiClient.post<ApiResponse<Employee & { apiKey?: string }>>('/employees', data);
    return response.data.data;
  },

  /**
   * Update an employee
   */
  async updateEmployee(id: string, data: Partial<CreateEmployeeData & { isActive?: boolean }>): Promise<Employee> {
    const response = await apiClient.put<ApiResponse<Employee>>(`/employees/${id}`, data);
    return response.data.data;
  },

  /**
   * Deactivate an employee
   */
  async deactivateEmployee(id: string): Promise<Employee> {
    const response = await apiClient.delete<ApiResponse<Employee>>(`/employees/${id}`);
    return response.data.data;
  },

  /**
   * Get licenses for an employee
   */
  async getLicenses(employeeId: string): Promise<EmployeeLicense[]> {
    const response = await apiClient.get<ApiResponse<EmployeeLicense[]>>(`/employees/${employeeId}/licenses`);
    return response.data.data;
  },

  /**
   * Add a license to an employee
   */
  async addLicense(employeeId: string, data: CreateLicenseData): Promise<EmployeeLicense> {
    const response = await apiClient.post<ApiResponse<EmployeeLicense>>(`/employees/${employeeId}/licenses`, data);
    return response.data.data;
  },

  /**
   * Update a license
   */
  async updateLicense(employeeId: string, licenseId: string, data: Partial<CreateLicenseData & { isActive?: boolean }>): Promise<EmployeeLicense> {
    const response = await apiClient.put<ApiResponse<EmployeeLicense>>(`/employees/${employeeId}/licenses/${licenseId}`, data);
    return response.data.data;
  },

  /**
   * Delete a license
   */
  async deleteLicense(employeeId: string, licenseId: string): Promise<void> {
    await apiClient.delete(`/employees/${employeeId}/licenses/${licenseId}`);
  },

  /**
   * Get time cards for an employee
   */
  async getTimeCards(employeeId: string, params?: {
    startDate?: string;
    endDate?: string;
    jobId?: string;
  }): Promise<TimeCard[]> {
    const response = await apiClient.get<ApiResponse<TimeCard[]>>(`/employees/${employeeId}/time-cards`, { params });
    return response.data.data;
  },

  /**
   * Clock in
   */
  async clockIn(employeeId: string, data?: { jobId?: string; notes?: string }): Promise<TimeCard> {
    const response = await apiClient.post<ApiResponse<TimeCard>>(`/employees/${employeeId}/time-cards/clock-in`, data || {});
    return response.data.data;
  },

  /**
   * Clock out
   */
  async clockOut(employeeId: string, timeCardId: string, data?: { breakMinutes?: number; notes?: string }): Promise<TimeCard> {
    const response = await apiClient.post<ApiResponse<TimeCard>>(`/employees/${employeeId}/time-cards/${timeCardId}/clock-out`, data || {});
    return response.data.data;
  },

  /**
   * Approve a time card
   */
  async approveTimeCard(employeeId: string, timeCardId: string): Promise<TimeCard> {
    const response = await apiClient.put<ApiResponse<TimeCard>>(`/employees/${employeeId}/time-cards/${timeCardId}/approve`);
    return response.data.data;
  },

  /**
   * Get job assignments for an employee
   */
  async getJobAssignments(employeeId: string, params?: { status?: string }): Promise<JobAssignment[]> {
    const response = await apiClient.get<ApiResponse<JobAssignment[]>>(`/employees/${employeeId}/job-assignments`, { params });
    return response.data.data;
  },

  /**
   * Assign an employee to a job
   */
  async assignToJob(employeeId: string, data: { jobId: string; role?: string; notes?: string }): Promise<JobAssignment> {
    const response = await apiClient.post<ApiResponse<JobAssignment>>(`/employees/${employeeId}/job-assignments`, data);
    return response.data.data;
  },

  /**
   * Remove an employee from a job
   */
  async removeFromJob(employeeId: string, assignmentId: string): Promise<void> {
    await apiClient.delete(`/employees/${employeeId}/job-assignments/${assignmentId}`);
  },

  /**
   * Import employees from QuickBooks
   */
  async importFromQuickBooks(): Promise<{
    imported: number;
    updated: number;
    failed: number;
    results: Array<{
      quickbooksId: string;
      name: string;
      email?: string;
      status: 'created' | 'updated' | 'failed';
      error?: string;
    }>;
  }> {
    const response = await apiClient.post<ApiResponse<{
      imported: number;
      updated: number;
      failed: number;
      results: Array<{
        quickbooksId: string;
        name: string;
        email?: string;
        status: 'created' | 'updated' | 'failed';
        error?: string;
      }>;
    }>>('/quickbooks/employees/import');
    return response.data.data;
  },
};

