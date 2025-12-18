/**
 * OCR Service Unit Tests
 */

import {
  extractTextFromImage,
  extractBusinessCardData,
  extractStructuredDataFromImage,
  isOCRConfigured,
} from '../../services/ocrService';

jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn(),
      },
    },
  }));
});

describe('OCRService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('isOCRConfigured', () => {
    it('should return false when OpenAI not configured', () => {
      // Mock environment to not have API key
      process.env.OPENAI_API_KEY = '';
      jest.resetModules();
      
      const result = isOCRConfigured();
      expect(result).toBe(false);
    });
  });

  describe('extractTextFromImage', () => {
    it('should extract text from image URL', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: 'Extracted text from image',
          },
        }],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.chat.completions.create.mockResolvedValue(mockResponse);

      // Mock environment
      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const result = await extractTextFromImage('https://example.com/image.jpg');

      expect(result).toHaveProperty('text');
      expect(result.text).toBe('Extracted text from image');
    });

    it('should extract text from image buffer', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: 'Extracted text from buffer',
          },
        }],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.chat.completions.create.mockResolvedValue(mockResponse);

      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const buffer = Buffer.from('fake-image-data');
      const result = await extractTextFromImage(buffer);

      expect(result).toHaveProperty('text');
    });

    it('should throw error when OpenAI not configured', async () => {
      process.env.OPENAI_API_KEY = '';
      jest.resetModules();

      await expect(extractTextFromImage('https://example.com/image.jpg')).rejects.toThrow(
        'OpenAI API key not configured'
      );
    });
  });

  describe('extractBusinessCardData', () => {
    it('should extract business card data from image', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              name: 'John Doe',
              company: 'Test Company',
              email: 'john@example.com',
              phone: '555-1234',
            }),
          },
        }],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.chat.completions.create.mockResolvedValue(mockResponse);

      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const result = await extractBusinessCardData('https://example.com/card.jpg');

      expect(result).toHaveProperty('name');
      expect(result).toHaveProperty('email');
    });
  });

  describe('extractStructuredDataFromImage', () => {
    it('should extract structured data from image', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              field1: 'value1',
              field2: 'value2',
            }),
          },
        }],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.chat.completions.create.mockResolvedValue(mockResponse);

      process.env.OPENAI_API_KEY = 'test-key';
      jest.resetModules();

      const result = await extractStructuredDataFromImage('https://example.com/image.jpg', {
        fields: ['field1', 'field2'],
      });

      expect(result).toHaveProperty('structured');
      expect(result.structured).toHaveProperty('field1');
    });
  });
});

