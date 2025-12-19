/**
 * Customer Service Tests
 */

import { customerService } from '../../services/customerService';
import apiClient from '../../config/api';
import { localStorageService } from '../../services/localStorageService';

// Mock dependencies
jest.mock('../../config/api');
jest.mock('../../services/localStorageService');

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;
const mockedLocalStorage = localStorageService as jest.Mocked<typeof localStorageService>;

describe('customerService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getCustomers', () => {
    it('fetches customers from server and saves to local storage', async () => {
      const mockCustomers = [
        { id: '1', name: 'Customer 1', primaryEmail: 'customer1@example.com' },
        { id: '2', name: 'Customer 2', primaryEmail: 'customer2@example.com' },
      ];

      mockedApiClient.get.mockResolvedValueOnce({
        data: { success: true, data: mockCustomers },
      } as any);

      mockedLocalStorage.saveCustomers.mockResolvedValueOnce(undefined);

      const result = await customerService.getCustomers();

      expect(mockedApiClient.get).toHaveBeenCalledWith('/customers');
      expect(mockedLocalStorage.saveCustomers).toHaveBeenCalledWith(mockCustomers);
      expect(result).toEqual(mockCustomers);
    });

    it('returns cached customers when server is unavailable', async () => {
      const cachedCustomers = [
        { id: '1', name: 'Customer 1' },
      ];

      mockedApiClient.get.mockRejectedValueOnce(new Error('Network error'));
      mockedLocalStorage.getCustomers.mockResolvedValueOnce(cachedCustomers);

      const result = await customerService.getCustomers();

      expect(result).toEqual(cachedCustomers);
    });
  });

  describe('getCustomer', () => {
    it('fetches a single customer by ID', async () => {
      const mockCustomer = { id: '1', name: 'Customer 1' };

      mockedApiClient.get.mockResolvedValueOnce({
        data: { success: true, data: mockCustomer },
      } as any);

      const result = await customerService.getCustomer('1');

      expect(mockedApiClient.get).toHaveBeenCalledWith('/customers/1');
      expect(result).toEqual(mockCustomer);
    });
  });

  describe('createCustomer', () => {
    it('creates a new customer', async () => {
      const customerData = {
        name: 'New Customer',
        primaryEmail: 'new@example.com',
      };
      const mockCustomer = { id: '1', ...customerData };

      mockedApiClient.post.mockResolvedValueOnce({
        data: { success: true, data: mockCustomer },
      } as any);

      const result = await customerService.createCustomer(customerData);

      expect(mockedApiClient.post).toHaveBeenCalledWith('/customers', customerData);
      expect(result).toEqual(mockCustomer);
    });
  });

  describe('updateCustomer', () => {
    it('updates an existing customer', async () => {
      const updates = { name: 'Updated Customer' };
      const mockCustomer = { id: '1', name: 'Updated Customer' };

      mockedApiClient.patch.mockResolvedValueOnce({
        data: { success: true, data: mockCustomer },
      } as any);

      const result = await customerService.updateCustomer('1', updates);

      expect(mockedApiClient.patch).toHaveBeenCalledWith('/customers/1', updates);
      expect(result).toEqual(mockCustomer);
    });
  });

  describe('deleteCustomer', () => {
    it('deletes a customer', async () => {
      mockedApiClient.delete.mockResolvedValueOnce({} as any);

      await customerService.deleteCustomer('1');

      expect(mockedApiClient.delete).toHaveBeenCalledWith('/customers/1');
    });
  });
});

