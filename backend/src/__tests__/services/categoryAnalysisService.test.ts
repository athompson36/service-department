/**
 * Category Analysis Service Unit Tests
 */

import {
  suggestCategory,
  batchSuggestCategories,
} from '../../services/categoryAnalysisService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');

describe('CategoryAnalysisService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('suggestCategory', () => {
    it('should suggest category for electrical part', async () => {
      const mockResponse = JSON.stringify({
        category: 'Boxes',
        confidence: 0.95,
        reasoning: 'This is a junction box based on the name and description',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await suggestCategory({
        name: '4x4 Junction Box',
        description: 'Metal junction box',
      });

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('reasoning');
      expect(result.category).toBe('Boxes');
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
    });

    it('should handle wire parts', async () => {
      const mockResponse = JSON.stringify({
        category: 'Wire & Cable',
        confidence: 0.9,
        reasoning: 'This is electrical wire',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await suggestCategory({
        name: '12 AWG THHN Wire',
        description: 'Electrical wire',
      });

      expect(result.category).toBe('Wire & Cable');
    });

    it('should handle conduit parts', async () => {
      const mockResponse = JSON.stringify({
        category: 'Conduit',
        confidence: 0.92,
        reasoning: 'This is electrical conduit',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await suggestCategory({
        name: '1/2" EMT Conduit',
        description: 'Electrical metallic tubing',
      });

      expect(result.category).toBe('Conduit');
    });

    it('should fallback on error', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await suggestCategory({
        name: 'Test Part',
      });

      expect(result).toHaveProperty('category');
      expect(result).toHaveProperty('confidence');
    });

    it('should normalize category name', async () => {
      const mockResponse = JSON.stringify({
        category: 'boxes',
        confidence: 0.9,
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await suggestCategory({
        name: 'Junction Box',
      });

      expect(result.category).toBe('Boxes'); // Should be capitalized
    });
  });

  describe('batchSuggestCategories', () => {
    it('should suggest categories for multiple parts', async () => {
      const mockResponse = JSON.stringify({
        category: 'Boxes',
        confidence: 0.9,
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const parts = [
        { name: 'Junction Box' },
        { name: 'Outlet Box' },
        { name: 'Switch Box' },
      ];

      const results = await batchSuggestCategories(parts);

      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBe(parts.length);
      results.forEach(result => {
        expect(result).toHaveProperty('category');
        expect(result).toHaveProperty('confidence');
      });
    });
  });
});

