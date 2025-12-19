/**
 * Transcription Service Tests
 */

import { transcriptionService } from '../../services/transcriptionService';
import apiClient from '../../config/api';

// Mock apiClient
jest.mock('../../config/api', () => ({
  post: jest.fn(),
}));

describe('transcriptionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('transcribeAudio', () => {
    it('transcribes audio successfully', async () => {
      const mockResult = {
        text: 'Hello world',
        language: 'en',
        duration: 5.2,
      };

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { data: mockResult },
      });

      const result = await transcriptionService.transcribeAudio('audio-uri');

      expect(apiClient.post).toHaveBeenCalledWith(
        '/transcription/audio',
        expect.any(FormData),
        expect.any(Object)
      );
      expect(result).toEqual(mockResult);
    });

    it('handles transcription errors', async () => {
      (apiClient.post as jest.Mock).mockRejectedValueOnce(
        new Error('Transcription failed')
      );

      await expect(
        transcriptionService.transcribeAudio('audio-uri')
      ).rejects.toThrow('Transcription failed');
    });
  });
});

