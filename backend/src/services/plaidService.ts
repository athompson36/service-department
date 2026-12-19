/**
 * Plaid Service
 * 
 * Handles Plaid API integration for bank account connections
 */

import { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } from 'plaid';
import prisma from '../lib/prisma';
import { env } from '../config/env';

// Initialize Plaid client
let plaidClient: PlaidApi | null = null;

if (process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET) {
  const configuration = new Configuration({
    basePath: process.env.PLAID_ENV === 'production' 
      ? PlaidEnvironments.production 
      : PlaidEnvironments.sandbox,
    baseOptions: {
      headers: {
        'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
        'PLAID-SECRET': process.env.PLAID_SECRET,
      },
    },
  });

  plaidClient = new PlaidApi(configuration);
}

/**
 * Create a Plaid Link token for connecting a bank account
 */
export async function createLinkToken(userId?: string): Promise<{ link_token: string }> {
  if (!plaidClient) {
    throw new Error('Plaid client not configured. Please set PLAID_CLIENT_ID and PLAID_SECRET.');
  }

  const request = {
    user: {
      client_user_id: userId || 'default_user',
    },
    client_name: 'The Service Department',
    products: [Products.Transactions, Products.Auth],
    country_codes: [CountryCode.Us],
    language: 'en',
  };

  try {
    const response = await plaidClient.linkTokenCreate(request);
    return { link_token: response.data.link_token };
  } catch (error: any) {
    console.error('Error creating Plaid link token:', error);
    throw new Error(`Failed to create Plaid link token: ${error.message}`);
  }
}

/**
 * Exchange public token for access token and store bank account
 */
export async function exchangePublicToken(
  publicToken: string,
  accountName?: string
): Promise<any> {
  if (!plaidClient) {
    throw new Error('Plaid client not configured.');
  }

  try {
    // Exchange public token for access token
    const response = await plaidClient.itemPublicTokenExchange({
      public_token: publicToken,
    });

    const accessToken = response.data.access_token;
    const itemId = response.data.item_id;

    // Get account information
    const accountsResponse = await plaidClient.accountsGet({
      access_token: accessToken,
    });

    const accounts = accountsResponse.data.accounts;
    const institution = accountsResponse.data.item?.institution_id 
      ? await getInstitutionName(accountsResponse.data.item.institution_id)
      : null;

    // Store each account with access token
    const storedAccounts = [];
    for (const account of accounts) {
      // Check if account already exists
      const existing = await prisma.bankAccount.findUnique({
        where: { plaidAccountId: account.account_id },
      });

      if (existing) {
        // Update existing account with new access token
        const updated = await prisma.bankAccount.update({
          where: { id: existing.id },
          data: {
            plaidItemId: itemId,
            plaidAccessToken: accessToken, // Store access token (should be encrypted in production)
            name: accountName || account.name || `${institution || 'Bank'} - ${account.mask || ''}`,
            institutionName: institution,
            accountType: account.type || null,
            accountSubtype: account.subtype || null,
            mask: account.mask || null,
            isActive: true,
            lastSyncedAt: new Date(),
          },
        });
        storedAccounts.push(updated);
      } else {
        // Create new account
        const bankAccount = await prisma.bankAccount.create({
          data: {
            plaidItemId: itemId,
            plaidAccountId: account.account_id,
            plaidAccessToken: accessToken, // Store access token (should be encrypted in production)
            name: accountName || account.name || `${institution || 'Bank'} - ${account.mask || ''}`,
            institutionName: institution,
            accountType: account.type || null,
            accountSubtype: account.subtype || null,
            mask: account.mask || null,
            isActive: true,
            lastSyncedAt: new Date(),
          },
        });
        storedAccounts.push(bankAccount);
      }
    }

    return {
      accounts: storedAccounts,
      itemId,
    };
  } catch (error: any) {
    console.error('Error exchanging Plaid public token:', error);
    throw new Error(`Failed to exchange public token: ${error.message}`);
  }
}

/**
 * Get institution name from Plaid
 */
async function getInstitutionName(institutionId: string): Promise<string | null> {
  if (!plaidClient) {
    return null;
  }

  try {
    const response = await plaidClient.institutionsGetById({
      institution_id: institutionId,
      country_codes: [CountryCode.Us],
    });
    return response.data.institution.name || null;
  } catch (error) {
    console.error('Error fetching institution name:', error);
    return null;
  }
}

/**
 * Fetch transactions from Plaid for a bank account
 */
export async function fetchTransactions(
  accountId: string,
  startDate?: Date,
  endDate?: Date
): Promise<any[]> {
  if (!plaidClient) {
    throw new Error('Plaid client not configured.');
  }

  const bankAccount = await prisma.bankAccount.findUnique({
    where: { id: accountId },
  });

  if (!bankAccount || !bankAccount.plaidItemId) {
    throw new Error('Bank account not found or not connected via Plaid.');
  }

  // Get access token from stored account
  if (!bankAccount.plaidAccessToken) {
    throw new Error('Plaid access token not available. Please reconnect the account.');
  }

  const accessToken = bankAccount.plaidAccessToken;

  const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: 30 days ago
  const end = endDate || new Date();

  try {
    const response = await plaidClient.transactionsGet({
      access_token: accessToken,
      start_date: start.toISOString().split('T')[0],
      end_date: end.toISOString().split('T')[0],
      options: bankAccount.plaidAccountId ? { account_ids: [bankAccount.plaidAccountId] } : undefined,
    });

    return response.data.transactions || [];
  } catch (error: any) {
    console.error('Error fetching transactions from Plaid:', error);
    throw new Error(`Failed to fetch transactions: ${error.message}`);
  }
}

/**
 * Sync transactions for a bank account
 */
export async function syncAccountTransactions(accountId: string): Promise<{
  imported: number;
  updated: number;
}> {
  const bankAccount = await prisma.bankAccount.findUnique({
    where: { id: accountId },
  });

  if (!bankAccount) {
    throw new Error('Bank account not found.');
  }

  // Fetch transactions from Plaid
  const transactions = await fetchTransactions(accountId);

  let imported = 0;
  let updated = 0;

  for (const transaction of transactions) {
    const amount = Math.abs(transaction.amount);
    // In Plaid, positive amounts represent money leaving the account (debit) and negative amounts represent deposits (credit)
    const type = transaction.amount > 0 ? 'debit' : 'credit';

    // Check if transaction already exists
    const existing = await prisma.bankTransaction.findUnique({
      where: { externalId: transaction.transaction_id },
    });

    if (existing) {
      // Update existing transaction
      await prisma.bankTransaction.update({
        where: { id: existing.id },
        data: {
          amount,
          type,
          postedAt: new Date(transaction.date),
          description: transaction.name || transaction.merchant_name || null,
          category: transaction.category?.[0] || null,
          merchantName: transaction.merchant_name || null,
        },
      });
      updated++;
    } else {
      // Create new transaction
      await prisma.bankTransaction.create({
        data: {
          externalId: transaction.transaction_id,
          accountId: accountId,
          amount,
          type,
          postedAt: new Date(transaction.date),
          description: transaction.name || transaction.merchant_name || null,
          category: transaction.category?.[0] || null,
          merchantName: transaction.merchant_name || null,
        },
      });
      imported++;
    }
  }

  // Update last synced timestamp
  await prisma.bankAccount.update({
    where: { id: accountId },
    data: {
      lastSyncedAt: new Date(),
    },
  });

  return { imported, updated };
}

