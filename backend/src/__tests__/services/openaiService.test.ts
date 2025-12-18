/**
 * OpenAI Service Unit Tests
 */

import {
  interpretJob,
  analyzeJobImages,
  extractMaterialListFromImages,
} from '../../services/openaiService';
import { executeAgentTask, isAgentEnabled } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');

describe('OpenAIService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('interpretJob', () => {
    it('should interpret job from description', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(true);

      const mockResponse = JSON.stringify({
        scope: 'Install electrical outlets',
        materials: [
          { partName: 'Outlet', quantity: 5 },
          { partName: 'Wire', quantity: 50 },
        ],
        laborEstimate: {
          hours: 4,
          description: 'Standard installation',
        },
        specialRequirements: [],
        estimatedDifficulty: 'low',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await interpretJob({
        jobDescription: 'Install 5 outlets',
      });

      expect(result).toHaveProperty('scope');
      expect(result).toHaveProperty('materials');
      expect(result.materials.length).toBeGreaterThan(0);
    });

    it('should return default interpretation if agent disabled', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(false);

      const result = await interpretJob({
        jobDescription: 'Test job',
      });

      expect(result.scope).toBe('Test job');
      expect(result.materials).toEqual([]);
    });

    it('should handle errors gracefully', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(true);
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      const result = await interpretJob({
        jobDescription: 'Test job',
      });

      expect(result.scope).toBe('Test job');
      expect(result.materials).toEqual([]);
    });
  });

  describe('analyzeJobImages', () => {
    it('should analyze job images', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(true);

      const mockResponse = JSON.stringify({
        materials: [
          { partName: 'Wire', quantity: 100 },
          { partName: 'Conduit', quantity: 20 },
        ],
        observations: ['Good access', 'Standard installation'],
        workScope: 'Install electrical wiring',
        estimatedDifficulty: 'medium',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await analyzeJobImages([
        'https://example.com/image1.jpg',
        'https://example.com/image2.jpg',
      ]);

      expect(result).toHaveProperty('materials');
      expect(result).toHaveProperty('observations');
      expect(result.materials.length).toBeGreaterThan(0);
    });

    it('should return empty result if agent disabled', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(false);

      const result = await analyzeJobImages(['https://example.com/image.jpg']);

      expect(result.materials).toEqual([]);
      expect(result.observations).toEqual([]);
    });

    it('should return empty result if no images', async () => {
      const result = await analyzeJobImages([]);

      expect(result.materials).toEqual([]);
      expect(result.observations).toEqual([]);
    });
  });

  describe('extractMaterialListFromImages', () => {
    it('should extract material list from images', async () => {
      (isAgentEnabled as jest.Mock).mockReturnValue(true);

      const mockResponse = JSON.stringify({
        materials: [
          { partName: 'Wire', quantity: 50 },
          { partName: 'Outlet', quantity: 10 },
        ],
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await extractMaterialListFromImages([
        'https://example.com/image.jpg',
      ]);

      expect(result).toBeInstanceOf(Array);
      expect(result.length).toBeGreaterThan(0);
    });
  });
});

