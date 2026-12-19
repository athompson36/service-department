/**
 * API Service Tests
 */

import apiService, { apiClient } from '../../services/apiService';

describe('apiService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    apiService.setApiKey('test-api-key');
  });

  describe('getCustomers', () => {
    it('fetches customers successfully with Bearer authorization', async () => {
      const mockCustomers = [
        { id: '1', name: 'Customer 1' },
        { id: '2', name: 'Customer 2' },
      ];

      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { data: mockCustomers },
      });

      const result = await apiService.getCustomers();

      expect(getSpy).toHaveBeenCalledWith('/customers');
      expect(apiClient.defaults.headers.common['Authorization']).toBe('Bearer test-api-key');
      expect(result).toEqual(mockCustomers);
    });

    it('propagates API errors cleanly', async () => {
      jest.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('Not found'));

      await expect(apiService.getCustomers()).rejects.toThrow('Not found');
    });
  });

  describe('payroll endpoints (no double /api/v1 prefix)', () => {
    it('fetches payroll runs from /payroll/runs and unwraps runs array', async () => {
      const runs = [{ id: 'run-1', runNumber: 'PR-2026-001', status: 'calculated' }];
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { runs, total: 1 },
      });

      const result = await apiService.getPayrollRuns();
      expect(getSpy).toHaveBeenCalledWith('/payroll/runs');
      expect(result).toEqual(runs);
    });

    it('fetches employee bank accounts from /employee-bank-accounts', async () => {
      const accounts = [{ id: 'acct-1', accountType: 'checking' }];
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: accounts,
      });

      const result = await apiService.getEmployeeBankAccounts();
      expect(getSpy).toHaveBeenCalledWith('/employee-bank-accounts');
      expect(result).toEqual(accounts);
    });
  });

  describe('setApiKey', () => {
    it('sets and clears API key and Authorization header', () => {
      apiService.setApiKey('new-key');
      expect(apiService.getApiKey()).toBe('new-key');
      expect(apiClient.defaults.headers.common['Authorization']).toBe('Bearer new-key');

      apiService.setApiKey(null);
      expect(apiService.getApiKey()).toBeNull();
      expect(apiClient.defaults.headers.common['Authorization']).toBeUndefined();
    });
  });
});
