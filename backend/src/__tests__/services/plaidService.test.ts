/**
 * Plaid Service Unit Tests
 */

import {
  createLinkToken,
  exchangePublicToken,
  syncTransactions,
  getAccountBalance,
} from '../../services/plaidService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    bankAccount: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('plaid', () => ({
  Configuration: jest.fn(),
  PlaidApi: jest.fn().mockImplementation(() => ({
    linkTokenCreate: jest.fn(),
    itemPublicTokenExchange: jest.fn(),
    accountsGet: jest.fn(),
    transactionsSync: jest.fn(),
  })),
  PlaidEnvironments: {
    production: 'https://production.plaid.com',
    sandbox: 'https://sandbox.plaid.com',
  },
  Products: {
    Transactions: 'transactions',
    Auth: 'auth',
  },
  CountryCode: {
    Us: 'US',
  },
}));

describe('PlaidService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createLinkToken', () => {
    it('should create link token', async () => {
      const { PlaidApi } = require('plaid');
      const mockClient = new PlaidApi();
      mockClient.linkTokenCreate.mockResolvedValue({
        data: { link_token: 'test-link-token' },
      });

      process.env.PLAID_CLIENT_ID = 'test-client-id';
      process.env.PLAID_SECRET = 'test-secret';
      jest.resetModules();

      const result = await createLinkToken('user-123');

      expect(result).toHaveProperty('link_token');
      expect(result.link_token).toBe('test-link-token');
    });

    it('should throw error if Plaid not configured', async () => {
      process.env.PLAID_CLIENT_ID = '';
      process.env.PLAID_SECRET = '';
      jest.resetModules();

      await expect(createLinkToken()).rejects.toThrow('Plaid client not configured');
    });
  });

  describe('exchangePublicToken', () => {
    it('should exchange public token and store accounts', async () => {
      const { PlaidApi } = require('plaid');
      const mockClient = new PlaidApi();
      mockClient.itemPublicTokenExchange.mockResolvedValue({
        data: {
          access_token: 'test-access-token',
          item_id: 'test-item-id',
        },
      });
      mockClient.accountsGet.mockResolvedValue({
        data: {
          accounts: [
            {
              account_id: 'acc-123',
              name: 'Checking Account',
              type: 'depository',
              balances: {
                available: 1000,
                current: 1000,
              },
            },
          ],
          item: {
            institution_id: 'ins-123',
          },
        },
      });

      (prisma.bankAccount.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.bankAccount.create as jest.Mock).mockResolvedValue({
        id: 'bank-account-1',
        plaidAccountId: 'acc-123',
      });

      process.env.PLAID_CLIENT_ID = 'test-client-id';
      process.env.PLAID_SECRET = 'test-secret';
      jest.resetModules();

      const result = await exchangePublicToken('public-token', 'My Account');

      expect(result).toBeDefined();
      expect(prisma.bankAccount.create).toHaveBeenCalled();
    });

    it('should update existing account', async () => {
      const { PlaidApi } = require('plaid');
      const mockClient = new PlaidApi();
      mockClient.itemPublicTokenExchange.mockResolvedValue({
        data: {
          access_token: 'test-access-token',
          item_id: 'test-item-id',
        },
      });
      mockClient.accountsGet.mockResolvedValue({
        data: {
          accounts: [
            {
              account_id: 'acc-123',
              name: 'Checking Account',
            },
          ],
        },
      });

      (prisma.bankAccount.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-account',
        plaidAccountId: 'acc-123',
      });
      (prisma.bankAccount.update as jest.Mock).mockResolvedValue({
        id: 'existing-account',
      });

      process.env.PLAID_CLIENT_ID = 'test-client-id';
      process.env.PLAID_SECRET = 'test-secret';
      jest.resetModules();

      const result = await exchangePublicToken('public-token');

      expect(result).toBeDefined();
      expect(prisma.bankAccount.update).toHaveBeenCalled();
    });
  });

  describe('syncTransactions', () => {
    it('should sync transactions', async () => {
      const { PlaidApi } = require('plaid');
      const mockClient = new PlaidApi();
      mockClient.transactionsSync.mockResolvedValue({
        data: {
          added: [
            {
              transaction_id: 'txn-123',
              amount: 100,
              date: '2024-01-01',
            },
          ],
          modified: [],
          removed: [],
          has_more: false,
          next_cursor: null,
        },
      });

      process.env.PLAID_CLIENT_ID = 'test-client-id';
      process.env.PLAID_SECRET = 'test-secret';
      jest.resetModules();

      const result = await syncTransactions('bank-account-id');

      expect(result).toHaveProperty('added');
      expect(result).toHaveProperty('modified');
      expect(result).toHaveProperty('removed');
    });
  });

  describe('getAccountBalance', () => {
    it('should get account balance', async () => {
      const { PlaidApi } = require('plaid');
      const mockClient = new PlaidApi();
      mockClient.accountsGet.mockResolvedValue({
        data: {
          accounts: [
            {
              account_id: 'acc-123',
              balances: {
                available: 1000,
                current: 1000,
              },
            },
          ],
        },
      });

      (prisma.bankAccount.findUnique as jest.Mock).mockResolvedValue({
        id: 'bank-account-1',
        plaidAccessToken: 'test-access-token',
      });

      process.env.PLAID_CLIENT_ID = 'test-client-id';
      process.env.PLAID_SECRET = 'test-secret';
      jest.resetModules();

      const result = await getAccountBalance('bank-account-1');

      expect(result).toHaveProperty('available');
      expect(result).toHaveProperty('current');
    });
  });
});

