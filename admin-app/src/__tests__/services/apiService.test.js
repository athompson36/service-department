/**
 * API Service Tests
 */

import apiService from '../../services/apiService';
import { mockApiResponse } from '../utils/testHelpers';

// Mock fetch
global.fetch = jest.fn();

describe('apiService', () => {
  beforeEach(() => {
    fetch.mockClear();
    apiService.setApiKey('test-api-key');
  });

  describe('getCustomers', () => {
    it('fetches customers successfully', async () => {
      const mockCustomers = [
        { id: '1', name: 'Customer 1' },
        { id: '2', name: 'Customer 2' },
      ];

      fetch.mockResolvedValueOnce(mockApiResponse({ data: mockCustomers }));

      const result = await apiService.getCustomers();

      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/customers'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'x-api-key': 'test-api-key',
          }),
        })
      );
      expect(result).toEqual(mockCustomers);
    });

    it('handles API errors', async () => {
      fetch.mockResolvedValueOnce(mockApiResponse(
        { error: { message: 'Not found' } },
        404
      ));

      await expect(apiService.getCustomers()).rejects.toThrow();
    });
  });

  describe('setApiKey', () => {
    it('sets API key', () => {
      apiService.setApiKey('new-key');
      expect(apiService.getApiKey()).toBe('new-key');
    });
  });
});

