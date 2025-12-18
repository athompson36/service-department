/**
 * Compliance Service Unit Tests
 */

import {
  calculateReminders,
  getUpcomingComplianceItems,
  getComplianceItemsByType,
} from '../../services/complianceService';
import prisma from '../../lib/prisma';

jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    complianceItem: {
      findMany: jest.fn(),
    },
  },
}));

describe('ComplianceService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getUpcomingComplianceItems', () => {
    it('should get upcoming compliance items', async () => {
      const mockItems = [
        {
          id: 'item-1',
          name: 'License Renewal',
          expiresOn: new Date('2025-12-31'),
          type: 'license',
        },
      ];

      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue(mockItems);

      const upcoming = await getUpcomingComplianceItems(90);

      expect(upcoming).toBeInstanceOf(Array);
      expect(upcoming.length).toBeGreaterThan(0);
    });

    it('should filter by days ahead', async () => {
      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue([]);

      await getUpcomingComplianceItems(30);

      expect(prisma.complianceItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            expiresOn: expect.any(Object),
          }),
        })
      );
    });
  });

  describe('calculateReminders', () => {
    it('should calculate reminders for compliance items', async () => {
      const mockItems = [
        {
          id: 'item-1',
          name: 'License Renewal',
          expiresOn: new Date('2025-12-31'),
          type: 'license',
        },
      ];

      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue(mockItems);

      const reminders = await calculateReminders([30, 60, 90]);

      expect(reminders).toBeInstanceOf(Array);
    });

    it('should use default reminder days when not provided', async () => {
      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue([]);

      await calculateReminders();

      expect(prisma.complianceItem.findMany).toHaveBeenCalled();
    });
  });

  describe('getComplianceItemsByType', () => {
    it('should get compliance items by type', async () => {
      const mockItems = [
        {
          id: 'item-1',
          type: 'license',
          name: 'Electrical License',
        },
      ];

      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue(mockItems);

      const items = await getComplianceItemsByType('license');

      expect(items).toBeInstanceOf(Array);
      expect(prisma.complianceItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            type: 'license',
          }),
        })
      );
    });
  });
});

