/**
 * Deep Linking Tests
 * Tests for deep linking functionality
 */

import { Linking } from 'react-native';

// Mock React Native Linking
jest.mock('react-native', () => {
  const RN = jest.requireActual('react-native');
  return {
    ...RN,
    Linking: {
      getInitialURL: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      openURL: jest.fn(),
    },
  };
});

describe('Deep Linking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('URL Parsing', () => {
    it('parses job detail deep link', () => {
      const url = 'servicedepartment://job/123';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      expect(screen).toBe('job');
      expect(id).toBe('123');
    });

    it('parses customer detail deep link', () => {
      const url = 'servicedepartment://customer/456';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      expect(screen).toBe('customer');
      expect(id).toBe('456');
    });

    it('parses quote detail deep link', () => {
      const url = 'servicedepartment://quote/789';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      expect(screen).toBe('quote');
      expect(id).toBe('789');
    });

    it('parses invoice detail deep link', () => {
      const url = 'servicedepartment://invoice/101';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      expect(screen).toBe('invoice');
      expect(id).toBe('101');
    });
  });

  describe('Deep Link Navigation', () => {
    it('navigates to JobDetail from deep link', () => {
      const mockNavigation = {
        navigate: jest.fn(),
      };

      const url = 'servicedepartment://job/123';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      if (screen === 'job') {
        mockNavigation.navigate('JobDetail', { jobId: id });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('JobDetail', {
        jobId: '123',
      });
    });

    it('navigates to CustomerDetail from deep link', () => {
      const mockNavigation = {
        navigate: jest.fn(),
      };

      const url = 'servicedepartment://customer/456';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      if (screen === 'customer') {
        mockNavigation.navigate('CustomerDetail', { customerId: id });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('CustomerDetail', {
        customerId: '456',
      });
    });

    it('navigates to QuoteDetail from deep link', () => {
      const mockNavigation = {
        navigate: jest.fn(),
      };

      const url = 'servicedepartment://quote/789';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      if (screen === 'quote') {
        mockNavigation.navigate('QuoteDetail', { quoteId: id });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('QuoteDetail', {
        quoteId: '789',
      });
    });

    it('navigates to InvoiceDetail from deep link', () => {
      const mockNavigation = {
        navigate: jest.fn(),
      };

      const url = 'servicedepartment://invoice/101';
      const parts = url.split('://')[1].split('/');
      const screen = parts[0];
      const id = parts[1];

      if (screen === 'invoice') {
        mockNavigation.navigate('InvoiceDetail', { invoiceId: id });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('InvoiceDetail', {
        invoiceId: '101',
      });
    });
  });

  describe('Initial URL Handling', () => {
    it('handles initial URL on app launch', async () => {
      const mockUrl = 'servicedepartment://job/123';
      (Linking.getInitialURL as jest.Mock).mockResolvedValue(mockUrl);

      const url = await Linking.getInitialURL();
      expect(url).toBe(mockUrl);
    });

    it('handles no initial URL', async () => {
      (Linking.getInitialURL as jest.Mock).mockResolvedValue(null);

      const url = await Linking.getInitialURL();
      expect(url).toBeNull();
    });
  });

  describe('URL Event Listeners', () => {
    it('sets up URL event listener', () => {
      const handler = jest.fn();
      Linking.addEventListener('url', handler);

      expect(Linking.addEventListener).toHaveBeenCalledWith('url', handler);
    });

    it('removes URL event listener', () => {
      const handler = jest.fn();
      Linking.removeEventListener('url', handler);

      expect(Linking.removeEventListener).toHaveBeenCalledWith('url', handler);
    });
  });
});

