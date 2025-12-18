/**
 * CSV Analysis Service Unit Tests
 */

import {
  analyzeCSVStructure,
  validateMappings,
  applyMappingsToRows,
} from '../../services/csvAnalysisService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');
jest.mock('fs', () => ({
  readFileSync: jest.fn().mockReturnValue('Mock context file content'),
}));

describe('CSVAnalysisService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('analyzeCSVStructure', () => {
    it('should analyze CSV structure and map columns', async () => {
      const headers = ['Name', 'Part Number', 'Category', 'Description', 'Unit'];
      const sampleRows = [
        {
          Name: 'Wire',
          'Part Number': 'WIRE-001',
          Category: 'Wire & Cable',
          Description: 'Electrical wire',
          Unit: 'ft',
        },
      ];

      const mockResponse = JSON.stringify({
        mappings: {
          name: 'Name',
          partNumber: 'Part Number',
          category: 'Category',
          description: 'Description',
          defaultUnit: 'Unit',
        },
        sampleRows: sampleRows,
        confidence: 0.95,
        detectedFormat: 'standard',
        reasoning: 'Columns clearly map to database fields',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeCSVStructure(headers, sampleRows);

      expect(result).toHaveProperty('mappings');
      expect(result).toHaveProperty('sampleRows');
      expect(result).toHaveProperty('confidence');
      expect(result.mappings.name).toBe('Name');
      expect(result.mappings.defaultUnit).toBe('Unit');
    });

    it('should handle different column names', async () => {
      const headers = ['Item Name', 'SKU', 'Type', 'Notes', 'UOM'];
      const sampleRows = [
        {
          'Item Name': 'Conduit',
          SKU: 'COND-001',
          Type: 'Conduit',
          Notes: 'PVC conduit',
          UOM: 'ft',
        },
      ];

      const mockResponse = JSON.stringify({
        mappings: {
          name: 'Item Name',
          partNumber: 'SKU',
          category: 'Type',
          description: 'Notes',
          defaultUnit: 'UOM',
        },
        sampleRows: sampleRows,
        confidence: 0.9,
        detectedFormat: 'custom',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeCSVStructure(headers, sampleRows);

      expect(result.mappings.name).toBe('Item Name');
      expect(result.mappings.defaultUnit).toBe('UOM');
    });

    it('should handle missing columns', async () => {
      const headers = ['Name', 'Category'];
      const sampleRows = [
        { Name: 'Wire', Category: 'Wire & Cable' },
      ];

      const mockResponse = JSON.stringify({
        mappings: {
          name: 'Name',
          category: 'Category',
        },
        sampleRows: sampleRows,
        confidence: 0.8,
        detectedFormat: 'minimal',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeCSVStructure(headers, sampleRows);

      expect(result.mappings.name).toBe('Name');
      expect(result.mappings.category).toBe('Category');
    });
  });

  describe('validateMappings', () => {
    it('should validate correct mappings', () => {
      const mappings = {
        name: 'Name',
        category: 'Category',
        defaultUnit: 'Unit',
      };

      const result = validateMappings(mappings, ['Name', 'Category', 'Unit']);

      expect(result).toBe(true);
    });

    it('should reject invalid mappings', () => {
      const mappings = {
        name: 'NonExistentColumn',
        category: 'Category',
      };

      const result = validateMappings(mappings, ['Name', 'Category']);

      expect(result).toBe(false);
    });
  });

  describe('applyMappingsToRows', () => {
    it('should apply mappings to CSV rows', () => {
      const mappings = {
        name: 'Name',
        partNumber: 'Part Number',
        category: 'Category',
        defaultUnit: 'Unit',
      };

      const rows = [
        {
          Name: 'Wire',
          'Part Number': 'WIRE-001',
          Category: 'Wire & Cable',
          Unit: 'ft',
        },
      ];

      const result = applyMappingsToRows(rows, mappings);

      expect(result).toBeInstanceOf(Array);
      expect(result[0]).toHaveProperty('name', 'Wire');
      expect(result[0]).toHaveProperty('category', 'Wire & Cable');
      expect(result[0]).toHaveProperty('defaultUnit', 'ft');
    });
  });
});

