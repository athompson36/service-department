/**
 * Parts Database Maintenance Service Unit Tests
 */

import {
  analyzeAndNormalizePart,
  validatePartData,
  checkForDuplicates,
} from '../../services/partsDatabaseMaintenanceService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');
jest.mock('fs', () => ({
  readFileSync: jest.fn().mockReturnValue('Mock maintenance context'),
}));

describe('PartsDatabaseMaintenanceService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('analyzeAndNormalizePart', () => {
    it('should analyze and normalize part', async () => {
      const mockResponse = JSON.stringify({
        name: '4x4 Junction Box',
        category: 'Boxes',
        description: 'Metal junction box',
        partNumber: 'JB-4X4',
        defaultUnit: 'each',
        normalized: true,
        confidence: 0.95,
        reasoning: 'Part name standardized and category assigned',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeAndNormalizePart({
        name: '4x4 JB',
        description: 'junction box',
        category: 'Boxes',
        defaultUnit: 'each',
      });

      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('defaultUnit');
      expect(result).toHaveProperty('normalized');
      expect(result).toHaveProperty('confidence');
      expect(result.normalized).toBe(true);
    });

    it('should preserve valid category', async () => {
      const mockResponse = JSON.stringify({
        name: 'Wire',
        category: 'Wire & Cable',
        defaultUnit: 'ft',
        normalized: true,
        confidence: 0.9,
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeAndNormalizePart({
        name: '12 AWG Wire',
        category: 'Wire & Cable',
        defaultUnit: 'ft',
      });

      expect(result.category).toBe('Wire & Cable');
    });

    it('should fix category/unit confusion', async () => {
      const mockResponse = JSON.stringify({
        name: 'Conduit',
        category: 'Conduit',
        defaultUnit: 'ft',
        normalized: true,
        confidence: 0.85,
        flags: ['category_unit_confusion_fixed'],
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeAndNormalizePart({
        name: 'EMT Conduit',
        category: 'ft', // Wrong - this is a unit
        defaultUnit: 'Conduit', // Wrong - this is a category
      });

      expect(result.category).toBe('Conduit');
      expect(result.defaultUnit).toBe('ft');
    });

    it('should handle errors gracefully', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await analyzeAndNormalizePart({
        name: 'Test Part',
      });

      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('defaultUnit');
    });
  });

  describe('validatePartData', () => {
    it('should validate correct part data', () => {
      const part = {
        name: 'Wire',
        category: 'Wire & Cable',
        defaultUnit: 'ft',
      };

      const result = validatePartData(part);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect missing required fields', () => {
      const part = {
        name: '',
        category: 'Wire & Cable',
      };

      const result = validatePartData(part);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect invalid unit', () => {
      const part = {
        name: 'Wire',
        category: 'Wire & Cable',
        defaultUnit: 'invalid-unit',
      };

      const result = validatePartData(part);

      expect(result.valid).toBe(false);
    });
  });

  describe('checkForDuplicates', () => {
    it('should detect duplicate parts', () => {
      const parts = [
        { name: 'Wire', partNumber: 'WIRE-001' },
        { name: 'Wire', partNumber: 'WIRE-001' },
        { name: 'Conduit', partNumber: 'COND-001' },
      ];

      const result = checkForDuplicates(parts);

      expect(result.duplicates).toBeInstanceOf(Array);
      expect(result.duplicates.length).toBeGreaterThan(0);
    });

    it('should not flag unique parts', () => {
      const parts = [
        { name: 'Wire', partNumber: 'WIRE-001' },
        { name: 'Conduit', partNumber: 'COND-001' },
      ];

      const result = checkForDuplicates(parts);

      expect(result.duplicates).toHaveLength(0);
    });
  });
});

