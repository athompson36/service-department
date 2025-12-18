/**
 * Compliance Scanner Service Unit Tests
 */

import {
  scanComplianceDocument,
  analyzeComplianceStatus,
  identifyMissingComplianceRequirements,
} from '../../services/complianceScannerService';
import { executeAgentTask } from '../../services/aiAgentService';
import prisma from '../../lib/prisma';

jest.mock('../../services/aiAgentService');
jest.mock('../../lib/prisma', () => ({
  __esModule: true,
  default: {
    complianceItem: {
      findMany: jest.fn(),
    },
  },
}));

describe('ComplianceScannerService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('scanComplianceDocument', () => {
    it('should scan compliance document from text', async () => {
      const mockResponse = JSON.stringify({
        documentType: 'license',
        entityName: 'Test Company',
        identifier: 'LIC-12345',
        expirationDate: '2026-12-31',
        requirements: ['Valid license', 'Insurance'],
        missingItems: [],
        status: 'compliant',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await scanComplianceDocument('This is a license document...');

      expect(result).toHaveProperty('documentType', 'license');
      expect(result).toHaveProperty('entityName', 'Test Company');
      expect(result).toHaveProperty('identifier', 'LIC-12345');
      expect(result).toHaveProperty('status', 'compliant');
    });

    it('should scan compliance document from image URL', async () => {
      const mockResponse = JSON.stringify({
        documentType: 'permit',
        entityName: 'Test Company',
        identifier: 'PERM-67890',
        status: 'non-compliant',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await scanComplianceDocument('', 'https://example.com/document.jpg');

      expect(result).toHaveProperty('documentType');
    });

    it('should handle scanning errors', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      await expect(scanComplianceDocument('Test document')).rejects.toThrow();
    });
  });

  describe('analyzeComplianceStatus', () => {
    it('should analyze compliance status', async () => {
      const mockItems = [
        {
          id: 'item-1',
          expiresOn: new Date('2026-12-31'),
          status: 'active',
        },
        {
          id: 'item-2',
          expiresOn: new Date('2025-12-20'), // Expired
          status: 'active',
        },
      ];

      (prisma.complianceItem.findMany as jest.Mock).mockResolvedValue(mockItems);

      const result = await analyzeComplianceStatus();

      expect(result).toHaveProperty('compliant');
      expect(result).toHaveProperty('nonCompliant');
      expect(result).toHaveProperty('expiringSoon');
      expect(result).toHaveProperty('expired');
      expect(result).toHaveProperty('recommendations');
    });
  });

  describe('identifyMissingComplianceRequirements', () => {
    it('should identify missing compliance requirements', async () => {
      const mockResponse = JSON.stringify({
        requirements: [
          'Electrical Contractor License',
          'General Liability Insurance',
          'Workers Compensation Insurance',
        ],
        missing: [
          'Workers Compensation Insurance',
        ],
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await identifyMissingComplianceRequirements('electrical contractor', 'CA');

      expect(result).toBeInstanceOf(Array);
    });
  });
});

