/**
 * Sync Service Tests
 */

import { syncService } from '../../services/syncService';
import { jobService } from '../../services/jobService';
import { customerService } from '../../services/customerService';
import { localStorageService } from '../../services/localStorageService';

// Mock dependencies
jest.mock('../../services/jobService');
jest.mock('../../services/customerService');
jest.mock('../../services/localStorageService');

const mockedJobService = jobService as jest.Mocked<typeof jobService>;
const mockedCustomerService = customerService as jest.Mocked<typeof customerService>;
const mockedLocalStorage = localStorageService as jest.Mocked<typeof localStorageService>;

describe('syncService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('syncAll', () => {
    it('syncs all data types', async () => {
      mockedJobService.getJobs.mockResolvedValueOnce([]);
      mockedCustomerService.getCustomers.mockResolvedValueOnce([]);

      await syncService.syncAll();

      expect(mockedJobService.getJobs).toHaveBeenCalled();
      expect(mockedCustomerService.getCustomers).toHaveBeenCalled();
    });

    it('handles errors gracefully', async () => {
      mockedJobService.getJobs.mockRejectedValueOnce(new Error('Sync error'));

      await expect(syncService.syncAll()).resolves.not.toThrow();
    });
  });

  describe('syncJobs', () => {
    it('syncs jobs data', async () => {
      const mockJobs = [{ id: '1', jobNumber: 'JOB-001' }];
      mockedJobService.getJobs.mockResolvedValueOnce(mockJobs);

      await syncService.syncJobs();

      expect(mockedJobService.getJobs).toHaveBeenCalled();
    });
  });

  describe('syncCustomers', () => {
    it('syncs customers data', async () => {
      const mockCustomers = [{ id: '1', name: 'Customer 1' }];
      mockedCustomerService.getCustomers.mockResolvedValueOnce(mockCustomers);

      await syncService.syncCustomers();

      expect(mockedCustomerService.getCustomers).toHaveBeenCalled();
    });
  });

  describe('getLastSyncTime', () => {
    it('returns last sync time from storage', async () => {
      const mockTime = new Date().toISOString();
      mockedLocalStorage.getItem.mockResolvedValueOnce(mockTime);

      const result = await syncService.getLastSyncTime();

      expect(result).toBe(mockTime);
    });

    it('returns null when no sync time stored', async () => {
      mockedLocalStorage.getItem.mockResolvedValueOnce(null);

      const result = await syncService.getLastSyncTime();

      expect(result).toBeNull();
    });
  });

  describe('setLastSyncTime', () => {
    it('saves last sync time to storage', async () => {
      const time = new Date().toISOString();
      mockedLocalStorage.setItem.mockResolvedValueOnce(undefined);

      await syncService.setLastSyncTime(time);

      expect(mockedLocalStorage.setItem).toHaveBeenCalledWith('lastSyncTime', time);
    });
  });
});

