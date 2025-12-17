/**
 * Receipt Service
 * Handles receipt upload, categorization, and assignment
 */

import apiClient from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Receipt {
  id: string;
  imageUrl: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  ocrText?: string;
  extractedDataJson?: any;
  category?: string;
  accountCode?: string;
  taxDeductible: boolean;
  categorizationNotes?: string;
  assignedToInvoiceId?: string;
  assignedToSupplierInvoiceId?: string;
  assignedToJobId?: string;
  status: string;
  processedAt?: string;
  categorizedAt?: string;
  assignedAt?: string;
  uploadedBy?: string;
  uploadedVia?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  assignedToInvoice?: any;
  assignedToSupplierInvoice?: any;
  assignedToJob?: any;
}

export interface ReceiptAssignment {
  invoices: Array<{ id: string; invoiceNumber: string; total: number; matchScore: number }>;
  supplierInvoices: Array<{ id: string; invoiceNumber: string; amount: number; matchScore: number }>;
  jobs: Array<{ id: string; jobNumber: string; matchScore: number }>;
}

/**
 * Upload a receipt image
 */
export async function uploadReceipt(
  imageUri: string,
  notes?: string,
  jobId?: string,
  category?: string
): Promise<Receipt> {
  try {
    // Get API key
    const apiKey = await AsyncStorage.getItem('api_key');
    if (!apiKey) {
      throw new Error('API key not found');
    }

    // Create form data
    const formData = new FormData();
    formData.append('receipt', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `receipt-${Date.now()}.jpg`,
    } as any);
    if (notes) {
      formData.append('notes', notes);
    }
    if (jobId) {
      formData.append('jobId', jobId);
    }
    if (category) {
      formData.append('category', category);
    }

    const response = await apiClient.post('/receipts/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'x-api-key': apiKey,
      },
    });

    return response.data.data;
  } catch (error: any) {
    console.error('Error uploading receipt:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to upload receipt');
  }
}

/**
 * Get all receipts
 */
export async function getReceipts(filters?: {
  status?: string;
  category?: string;
  assigned?: boolean;
  limit?: number;
  offset?: number;
}): Promise<Receipt[]> {
  try {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.category) params.append('category', filters.category);
    if (filters?.assigned !== undefined) params.append('assigned', filters.assigned.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const response = await apiClient.get(`/receipts?${params.toString()}`);
    return response.data.data;
  } catch (error: any) {
    console.error('Error fetching receipts:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to fetch receipts');
  }
}

/**
 * Get a specific receipt
 */
export async function getReceipt(receiptId: string): Promise<Receipt> {
  try {
    const response = await apiClient.get(`/receipts/${receiptId}`);
    return response.data.data;
  } catch (error: any) {
    console.error('Error fetching receipt:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to fetch receipt');
  }
}

/**
 * Re-process a receipt
 */
export async function reprocessReceipt(receiptId: string): Promise<Receipt> {
  try {
    const response = await apiClient.post(`/receipts/${receiptId}/process`);
    return response.data.data;
  } catch (error: any) {
    console.error('Error reprocessing receipt:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to reprocess receipt');
  }
}

/**
 * Find potential assignments for a receipt
 */
export async function findReceiptAssignments(receiptId: string): Promise<ReceiptAssignment> {
  try {
    const response = await apiClient.get(`/receipts/${receiptId}/assignments`);
    return response.data.data;
  } catch (error: any) {
    console.error('Error finding receipt assignments:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to find assignments');
  }
}

/**
 * Assign receipt to invoice, supplier invoice, or job
 */
export async function assignReceipt(
  receiptId: string,
  type: 'invoice' | 'supplier-invoice' | 'job',
  assignmentId: string
): Promise<Receipt> {
  try {
    const response = await apiClient.post(`/receipts/${receiptId}/assign`, {
      type,
      assignmentId,
    });
    return response.data.data;
  } catch (error: any) {
    console.error('Error assigning receipt:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to assign receipt');
  }
}

/**
 * Get receipt image URL
 */
export function getReceiptImageUrl(receiptId: string): string {
  const baseUrl = apiClient.defaults.baseURL?.replace('/api/v1', '') || '';
  return `${baseUrl}/api/receipts/${receiptId}/image`;
}





