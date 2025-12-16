/**
 * Cost Savings Service
 * Fetch cost savings metrics from the backend
 */

import apiClient from '../config/api';

export interface CostSavingsSummary {
  totalMonthly: number;
  totalYearly: number;
  categories: Array<{
    category: string;
    totalMonthly: number;
    description: string;
    items: Array<{
      id: string;
      description: string;
      amount: number;
      source?: string;
    }>;
  }>;
  breakdown: {
    overhead: number;
    fees: number;
    automation: number;
    timeSavings: number;
    errorReduction: number;
  };
  trends: Array<{
    month: string;
    amount: number;
  }>;
}

/**
 * Get monthly savings summary
 */
export async function getMonthlySavingsSummary(): Promise<CostSavingsSummary> {
  try {
    const response = await apiClient.get('/cost-savings/summary');
    return response.data.data;
  } catch (error: any) {
    console.error('Error fetching cost savings summary:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to fetch cost savings summary');
  }
}

/**
 * Get total monthly savings (simple)
 */
export async function getTotalMonthlySavings(): Promise<number> {
  try {
    const response = await apiClient.get('/cost-savings/monthly');
    // Handle both response formats: { success: true, data: { totalMonthly } } or { data: { totalMonthly } }
    const data = response.data?.data || response.data;
    return data?.totalMonthly || data?.total || 0;
  } catch (error: any) {
    console.error('Error fetching monthly savings:', error);
    throw new Error(error.response?.data?.error?.message || 'Failed to fetch monthly savings');
  }
}

