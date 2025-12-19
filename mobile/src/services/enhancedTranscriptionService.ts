/**
 * Enhanced Transcription Service
 * Improved voice transcription with better error handling and retry logic
 */

import { Platform } from 'react-native';
import { transcriptionService, TranscriptionResult } from './transcriptionService';
import { logger } from './logger';

const log = logger.withContext('EnhancedTranscription');

export interface EnhancedTranscriptionOptions {
  maxRetries?: number;
  retryDelay?: number;
  useAppleSpeech?: boolean;
  language?: string;
}

export interface EnhancedTranscriptionResult {
  success: boolean;
  text: string;
  confidence?: number;
  language?: string;
  duration?: number;
  retries: number;
  error?: string;
  source: 'apple' | 'server' | 'fallback';
}

/**
 * Enhanced transcription with retry and fallback
 */
export async function transcribeWithRetry(
  audioUri: string,
  options: EnhancedTranscriptionOptions = {}
): Promise<EnhancedTranscriptionResult> {
  const {
    maxRetries = 3,
    retryDelay = 1000,
    useAppleSpeech = true,
    language = 'en-US',
  } = options;

  let lastError: Error | null = null;
  let retries = 0;

  // Try Apple Speech Recognition first (iOS only)
  if (useAppleSpeech && Platform.OS === 'ios') {
    try {
      const Voice = require('@react-native-voice/voice');
      if (Voice) {
        // Apple Speech Recognition would be handled in VoiceRecording component
        // This service focuses on server-side transcription
      }
    } catch (error) {
      log.debug('Apple Speech Recognition not available, using server transcription');
    }
  }

  // Server-side transcription with retry
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      log.debug(`Transcription attempt ${attempt + 1}/${maxRetries + 1}`, { audioUri });

      const result: TranscriptionResult = await transcriptionService.transcribeAudio(audioUri, {
        language,
      });

      if (result.text && result.text.trim().length > 0) {
        return {
          success: true,
          text: result.text,
          confidence: calculateConfidence(result),
          language: result.language,
          duration: result.duration,
          retries: attempt,
          source: 'server',
        };
      } else {
        throw new Error('Empty transcription result');
      }
    } catch (error: any) {
      lastError = error;
      retries = attempt;

      if (attempt < maxRetries) {
        log.warn(`Transcription attempt ${attempt + 1} failed, retrying...`, {
          error: error.message,
        });
        await new Promise(resolve => setTimeout(resolve, retryDelay * (attempt + 1)));
      } else {
        log.error('All transcription attempts failed', { error: error.message });
      }
    }
  }

  // All retries failed
  return {
    success: false,
    text: '',
    retries,
    error: lastError?.message || 'Transcription failed',
    source: 'server',
  };
}

/**
 * Calculate confidence score based on transcription result
 */
function calculateConfidence(result: TranscriptionResult): number {
  if (!result.text) {
    return 0;
  }

  let confidence = 50; // Base confidence

  // Increase confidence if we have segments (more detailed transcription)
  if (result.segments && result.segments.length > 0) {
    confidence += 20;
  }

  // Increase confidence if we have language detection
  if (result.language) {
    confidence += 10;
  }

  // Increase confidence if text length is reasonable (not too short, not too long)
  const textLength = result.text.length;
  if (textLength > 10 && textLength < 1000) {
    confidence += 20;
  }

  return Math.min(confidence, 100);
}

/**
 * Batch transcribe multiple audio files
 */
export async function batchTranscribe(
  audioUris: string[],
  options: EnhancedTranscriptionOptions = {}
): Promise<Array<{ uri: string; result: EnhancedTranscriptionResult }>> {
  const results = await Promise.all(
    audioUris.map(async (uri) => {
      const result = await transcribeWithRetry(uri, options);
      return { uri, result };
    })
  );

  return results;
}

