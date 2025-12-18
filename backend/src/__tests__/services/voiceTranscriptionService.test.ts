/**
 * Voice Transcription Service Unit Tests
 */

import {
  transcribeAudio,
  transcribeAudioFromBase64,
  transcribeText,
  isVoiceTranscriptionConfigured,
} from '../../services/voiceTranscriptionService';
import { getAgentApiKey } from '../../services/aiAgentService';

jest.mock('../../services/aiAgentService');
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    audio: {
      transcriptions: {
        create: jest.fn(),
      },
    },
  }));
});

describe('VoiceTranscriptionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('isVoiceTranscriptionConfigured', () => {
    it('should return true when configured', () => {
      (getAgentApiKey as jest.Mock).mockReturnValue('test-api-key');

      expect(isVoiceTranscriptionConfigured()).toBe(true);
    });

    it('should return false when not configured', () => {
      (getAgentApiKey as jest.Mock).mockReturnValue(undefined);

      expect(isVoiceTranscriptionConfigured()).toBe(false);
    });
  });

  describe('transcribeAudio', () => {
    it('should transcribe audio from file path', async () => {
      (getAgentApiKey as jest.Mock).mockReturnValue('test-api-key');

      const mockResponse = {
        text: 'Transcribed text',
        language: 'en',
        duration: 10.5,
        segments: [],
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.audio.transcriptions.create.mockResolvedValue(mockResponse);

      // Mock fs.readFileSync
      jest.mock('fs', () => ({
        readFileSync: jest.fn().mockReturnValue(Buffer.from('fake-audio-data')),
      }));

      const result = await transcribeAudio('/path/to/audio.mp3');

      expect(result).toHaveProperty('text', 'Transcribed text');
      expect(result).toHaveProperty('language', 'en');
    });

    it('should transcribe audio from buffer', async () => {
      (getAgentApiKey as jest.Mock).mockReturnValue('test-api-key');

      const mockResponse = {
        text: 'Transcribed from buffer',
      };

      const OpenAI = require('openai');
      const mockClient = new OpenAI();
      mockClient.audio.transcriptions.create.mockResolvedValue(mockResponse);

      const buffer = Buffer.from('fake-audio-data');
      const result = await transcribeAudio(buffer);

      expect(result).toHaveProperty('text');
    });

    it('should throw error if not configured', async () => {
      (getAgentApiKey as jest.Mock).mockReturnValue(undefined);

      await expect(transcribeAudio('/path/to/audio.mp3')).rejects.toThrow(
        'Voice transcription agent is not configured'
      );
    });
  });

  describe('transcribeText', () => {
    it('should process and improve text transcription', async () => {
      const mockResponse = JSON.stringify({
        correctedText: 'Corrected transcription text',
        confidence: 0.95,
        improvements: ['Fixed spelling', 'Added punctuation'],
      });

      const { executeAgentTask } = require('../../services/aiAgentService');
      executeAgentTask.mockResolvedValue(mockResponse);

      const result = await transcribeText('Raw transcription text', {
        language: 'en',
        context: 'job description',
      });

      expect(result).toHaveProperty('text');
      expect(result).toHaveProperty('confidence');
    });
  });
});

