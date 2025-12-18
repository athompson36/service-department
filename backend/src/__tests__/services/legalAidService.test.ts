/**
 * Legal Aid Service Unit Tests
 */

import {
  reviewContract,
  answerLegalQuestion,
  identifyRisks,
} from '../../services/legalAidService';
import { executeAgentTask } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');

describe('LegalAidService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('reviewContract', () => {
    it('should review contract', async () => {
      const mockResponse = JSON.stringify({
        summary: 'This is a standard service agreement',
        keyTerms: [
          {
            term: 'Payment Terms',
            description: 'Net 30 payment terms',
            importance: 'high',
          },
        ],
        risks: [
          {
            risk: 'Liability clause',
            severity: 'medium',
            recommendation: 'Review liability limitations',
          },
        ],
        recommendations: ['Clarify payment terms', 'Review liability clause'],
        overallAssessment: 'neutral',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await reviewContract(
        'This is a service agreement contract text...',
        'service agreement'
      );

      expect(result).toHaveProperty('summary');
      expect(result).toHaveProperty('keyTerms');
      expect(result).toHaveProperty('risks');
      expect(result).toHaveProperty('recommendations');
      expect(result).toHaveProperty('overallAssessment');
      expect(result.keyTerms).toBeInstanceOf(Array);
      expect(result.risks).toBeInstanceOf(Array);
    });

    it('should handle different contract types', async () => {
      const mockResponse = JSON.stringify({
        summary: 'Employment contract review',
        keyTerms: [],
        risks: [],
        recommendations: [],
        overallAssessment: 'neutral',
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await reviewContract('Employment contract text...', 'employment contract');

      expect(result).toHaveProperty('summary');
    });

    it('should handle errors', async () => {
      (executeAgentTask as jest.Mock).mockRejectedValue(new Error('AI service error'));

      await expect(reviewContract('Contract text...')).rejects.toThrow();
    });
  });

  describe('answerLegalQuestion', () => {
    it('should answer legal question', async () => {
      const mockResponse = JSON.stringify({
        answer: 'In most states, electrical contractors must be licensed...',
        relatedConcepts: ['Licensing', 'State regulations'],
        recommendations: ['Check state licensing requirements'],
        requiresAttorney: false,
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await answerLegalQuestion('Do I need a license to do electrical work?');

      expect(result).toHaveProperty('answer');
      expect(result).toHaveProperty('relatedConcepts');
      expect(result).toHaveProperty('recommendations');
      expect(result).toHaveProperty('requiresAttorney');
      expect(result.relatedConcepts).toBeInstanceOf(Array);
    });

    it('should identify when attorney is needed', async () => {
      const mockResponse = JSON.stringify({
        answer: 'This is a complex legal matter...',
        relatedConcepts: ['Contract law', 'Liability'],
        recommendations: ['Consult with an attorney'],
        requiresAttorney: true,
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await answerLegalQuestion('What are my legal obligations in this contract dispute?');

      expect(result.requiresAttorney).toBe(true);
    });
  });

  describe('identifyRisks', () => {
    it('should identify risks in contract', async () => {
      const mockResponse = JSON.stringify({
        risks: [
          {
            risk: 'Unlimited liability clause',
            severity: 'high',
            recommendation: 'Limit liability to contract value',
          },
        ],
      });

      (executeAgentTask as jest.Mock).mockResolvedValue(mockResponse);

      const result = await identifyRisks('Contract text with unlimited liability...');

      expect(result).toBeInstanceOf(Array);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty('risk');
      expect(result[0]).toHaveProperty('severity');
      expect(result[0]).toHaveProperty('recommendation');
    });
  });
});

