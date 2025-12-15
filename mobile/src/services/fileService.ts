/**
 * File Service
 * API functions for file upload/download
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface JobFile {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  uploadedBy?: string;
  uploadedVia?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export const fileService = {
  /**
   * Upload a file to a job (for staff/admin)
   */
  async uploadFile(
    jobId: string,
    fileUri: string,
    fileName: string,
    mimeType: string,
    description?: string
  ): Promise<JobFile> {
    const formData = new FormData();
    
    // @ts-ignore - FormData types don't match exactly
    formData.append('file', {
      uri: fileUri,
      type: mimeType,
      name: fileName,
    } as any);
    
    if (description) {
      formData.append('description', description);
    }
    
    formData.append('uploadedBy', 'staff');
    formData.append('uploadedVia', 'mobile_app');

    const response = await apiClient.post<ApiResponse<JobFile>>(
      `/files/jobs/${jobId}/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data.data;
  },

  /**
   * Get all files for a job
   */
  async getJobFiles(jobId: string): Promise<JobFile[]> {
    const response = await apiClient.get<ApiResponse<JobFile[]>>(`/files/jobs/${jobId}`);
    return response.data.data;
  },

  /**
   * Get file download URL
   */
  getFileDownloadUrl(fileId: string): string {
    return `${apiClient.defaults.baseURL}/files/${fileId}/download`;
  },

  /**
   * Get file view URL (for images/PDFs)
   */
  getFileViewUrl(fileId: string): string {
    return `${apiClient.defaults.baseURL}/files/${fileId}/view`;
  },

  /**
   * Delete a file
   */
  async deleteFile(fileId: string): Promise<void> {
    await apiClient.delete(`/files/${fileId}`);
  },
};

