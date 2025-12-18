/**
 * Chart of Accounts Service Unit Tests
 */

import {
  syncChartOfAccounts,
  getAccountMappings,
} from '../../services/chartOfAccountsService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    chartOfAccountsMapping: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

jest.mock('../../services/quickbooksService', () => ({
  getChartOfAccounts: jest.fn(),
}));

describe('ChartOfAccountsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('syncChartOfAccounts', () => {
    it('should sync chart of accounts from QuickBooks', async () => {
      const { getChartOfAccounts } = require('../../services/quickbooksService');
      getChartOfAccounts.mockResolvedValue([
        {
          Id: 'qb-account-1',
          Name: 'Materials',
          AccountType: 'Cost of Goods Sold',
        },
      ]);

      (prisma.chartOfAccountsMapping.upsert as jest.Mock).mockResolvedValue({
        id: 'mapping-1',
        quickbooksAccountId: 'qb-account-1',
        accountName: 'Materials',
      });

      const result = await syncChartOfAccounts();

      expect(result).toHaveProperty('synced');
      expect(result.synced).toBeGreaterThan(0);
    });

    it('should handle QuickBooks errors', async () => {
      const { getChartOfAccounts } = require('../../services/quickbooksService');
      getChartOfAccounts.mockRejectedValue(new Error('QuickBooks API error'));

      await expect(syncChartOfAccounts()).rejects.toThrow();
    });
  });

  describe('getAccountMappings', () => {
    it('should get account mappings', async () => {
      const mockMappings = [
        {
          id: 'mapping-1',
          quickbooksAccountId: 'qb-1',
          accountName: 'Materials',
          accountType: 'COGS',
        },
      ];

      (prisma.chartOfAccountsMapping.findMany as jest.Mock).mockResolvedValue(mockMappings);

      const mappings = await getAccountMappings();

      expect(mappings).toBeInstanceOf(Array);
      expect(mappings.length).toBeGreaterThan(0);
    });
  });
});

