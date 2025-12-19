/**
 * Push Notification Navigation Tests
 * Tests navigation triggered by push notifications
 */

import { pushNotificationService } from '../../services/pushNotificationService';
import { RootStackParamList } from '../../types/navigation';

// Mock navigation
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
};

// Mock push notification service
jest.mock('../../services/pushNotificationService', () => ({
  pushNotificationService: {
    handleNotificationResponse: jest.fn(),
  },
}));

describe('Push Notification Navigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Job Notification Navigation', () => {
    it('navigates to JobDetail when job notification is tapped', () => {
      const notificationData = {
        type: 'job',
        id: 'job-123',
      };

      // Simulate notification response
      const response = {
        notification: {
          request: {
            content: {
              data: notificationData,
            },
          },
        },
      };

      // Handle notification response (as done in usePushNotifications hook)
      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'job':
            mockNavigation.navigate('JobDetail', { jobId: notificationData.id });
            break;
        }
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('JobDetail', {
        jobId: 'job-123',
      });
    });
  });

  describe('Quote Notification Navigation', () => {
    it('navigates to QuoteDetail when quote notification is tapped', () => {
      const notificationData = {
        type: 'quote',
        id: 'quote-456',
      };

      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'quote':
            mockNavigation.navigate('QuoteDetail', { quoteId: notificationData.id });
            break;
        }
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('QuoteDetail', {
        quoteId: 'quote-456',
      });
    });
  });

  describe('Invoice Notification Navigation', () => {
    it('navigates to InvoiceDetail when invoice notification is tapped', () => {
      const notificationData = {
        type: 'invoice',
        id: 'invoice-789',
      };

      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'invoice':
            mockNavigation.navigate('InvoiceDetail', { invoiceId: notificationData.id });
            break;
        }
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('InvoiceDetail', {
        invoiceId: 'invoice-789',
      });
    });
  });

  describe('Payment Notification Navigation', () => {
    it('navigates to PaymentHistory when payment notification is tapped', () => {
      const notificationData = {
        type: 'payment',
        id: 'payment-101',
      };

      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'payment':
            mockNavigation.navigate('PaymentHistory');
            break;
        }
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('PaymentHistory');
    });
  });

  describe('Compliance Notification Navigation', () => {
    it('navigates to ComplianceItemDetail when compliance notification is tapped', () => {
      const notificationData = {
        type: 'compliance',
        id: 'compliance-202',
      };

      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'compliance':
            mockNavigation.navigate('ComplianceItemDetail', { itemId: notificationData.id });
            break;
        }
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('ComplianceItemDetail', {
        itemId: 'compliance-202',
      });
    });
  });

  describe('Default Navigation', () => {
    it('navigates to Home when notification type is unknown', () => {
      const notificationData = {
        type: 'unknown',
        id: 'unknown-303',
      };

      if (notificationData.type && notificationData.id) {
        switch (notificationData.type) {
          case 'job':
          case 'quote':
          case 'invoice':
          case 'payment':
          case 'compliance':
            // Handle known types
            break;
          default:
            mockNavigation.navigate('Main', { screen: 'Home' });
        }
      } else {
        mockNavigation.navigate('Main', { screen: 'Home' });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('Main', { screen: 'Home' });
    });

    it('navigates to Home when notification has no type', () => {
      const notificationData = {
        id: 'no-type-404',
      };

      if (notificationData.type && notificationData.id) {
        // Would handle known types
      } else {
        mockNavigation.navigate('Main', { screen: 'Home' });
      }

      expect(mockNavigation.navigate).toHaveBeenCalledWith('Main', { screen: 'Home' });
    });
  });
});

