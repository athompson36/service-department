/**
 * Offline Service Tests
 */

import { offlineService } from '../../services/offlineService';
import apiClient from '../../config/api';

// Mock dependencies
jest.mock('../../config/api');

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('offlineService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    offlineService.setOffline(false);
  });

  describe('isOffline', () => {
    it('returns false by default', () => {
      expect(offlineService.isOffline()).toBe(false);
    });

    it('returns true when set to offline', () => {
      offlineService.setOffline(true);
      expect(offlineService.isOffline()).toBe(true);
    });
  });

  describe('setOffline', () => {
    it('sets offline status', () => {
      offlineService.setOffline(true);
      expect(offlineService.isOffline()).toBe(true);
      
      offlineService.setOffline(false);
      expect(offlineService.isOffline()).toBe(false);
    });
  });

  describe('checkServerAvailability', () => {
    it('returns true when server is available', async () => {
      mockedApiClient.get.mockResolvedValueOnce({ status: 200 } as any);

      const result = await offlineService.checkServerAvailability();

      expect(result).toBe(true);
      expect(offlineService.isOffline()).toBe(false);
    });

    it('returns false when server is unavailable', async () => {
      mockedApiClient.get.mockRejectedValueOnce(new Error('Network error'));

      const result = await offlineService.checkServerAvailability();

      expect(result).toBe(false);
      expect(offlineService.isOffline()).toBe(true);
    });

    it('handles timeout errors', async () => {
      mockedApiClient.get.mockRejectedValueOnce(new Error('Timeout'));

      const result = await offlineService.checkServerAvailability();

      expect(result).toBe(false);
    });
  });

  describe('subscribe', () => {
    it('calls listener when offline status changes', () => {
      const listener = jest.fn();
      offlineService.subscribe(listener);

      offlineService.setOffline(true);

      expect(listener).toHaveBeenCalledWith(true);
    });

    it('returns unsubscribe function', () => {
      const listener = jest.fn();
      const unsubscribe = offlineService.subscribe(listener);

      unsubscribe();
      offlineService.setOffline(true);

      expect(listener).not.toHaveBeenCalled();
    });
  });
});

