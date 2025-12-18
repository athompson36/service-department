/**
 * Chart of Accounts Service
 * 
 * Handles mapping between internal accounts and QuickBooks chart of accounts
 */

import prisma from '../lib/prisma';
import { getChartOfAccounts } from './quickbooksService';

export interface AccountMapping {
  internalType: string; // 'revenue', 'expense', 'asset', 'liability', etc.
  quickbooksAccountId: string;
  quickbooksAccountName: string;
  category?: string; // 'material', 'labor', 'service', etc.
}

/**
 * Get account mappings
 */
export async function getAccountMappings(): Promise<AccountMapping[]> {
  // In production, this would be stored in the database
  // For now, return default mappings
  const defaultMappings: AccountMapping[] = [
    {
      internalType: 'revenue',
      quickbooksAccountId: '1',
      quickbooksAccountName: 'Service Revenue',
      category: 'service',
    },
    {
      internalType: 'expense',
      quickbooksAccountId: '2',
      quickbooksAccountName: 'Materials Expense',
      category: 'material',
    },
    {
      internalType: 'expense',
      quickbooksAccountId: '3',
      quickbooksAccountName: 'Labor Expense',
      category: 'labor',
    },
  ];

  return defaultMappings;
}

/**
 * Get QuickBooks account ID for a line item type
 */
export async function getAccountIdForLineItem(type: string, category?: string): Promise<string> {
  const mappings = await getAccountMappings();
  
  const mapping = mappings.find(m => 
    m.category === type || m.category === category
  );

  if (mapping) {
    return mapping.quickbooksAccountId;
  }

  // Default to first expense account if not found
  const defaultExpense = mappings.find(m => m.internalType === 'expense');
  return defaultExpense?.quickbooksAccountId || '1';
}

/**
 * Sync chart of accounts from QuickBooks
 */
export async function syncChartOfAccounts(): Promise<{
  accounts: any[];
  count: number;
}> {
  const accounts = await getChartOfAccounts();

  // In production, store these in a database table
  // For now, just return them

  return {
    accounts,
    count: accounts.length,
  };
}

/**
 * Map invoice line item to QuickBooks account
 */
export function mapLineItemToAccount(lineItem: any): string {
  // Map based on line item type
  const typeMapping: Record<string, string> = {
    material: '2', // Materials Expense
    labor: '3', // Labor Expense
    service: '1', // Service Revenue
    other: '1', // Default to Service Revenue
  };

  return typeMapping[lineItem.type] || '1';
}










