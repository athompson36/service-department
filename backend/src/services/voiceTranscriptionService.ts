/**
 * Voice Transcription Service
 * 
 * Handles voice note transcription using OpenAI Whisper API
 */

import OpenAI from 'openai';
import { isAgentEnabled, getAgentApiKey } from './aiAgentService';
import { getAgentConfig } from '../config/aiAgents';
import fs from 'fs';
import path from 'path';

// Store clients per API key
const clients = new Map<string, OpenAI>();

function getOpenAIClient(): OpenAI | null {
  // Get API key from voice-transcription agent
  const apiKey = getAgentApiKey('voice-transcription');
  
  if (!apiKey) {
    console.warn('Voice transcription agent API key not configured. Voice transcription disabled.');
    return null;
  }

  // Cache client per API key
  if (!clients.has(apiKey)) {
    clients.set(apiKey, new OpenAI({
      apiKey: apiKey,
    }));
  }

  return clients.get(apiKey)!;
}

export interface TranscriptionResult {
  text: string;
  language?: string;
  duration?: number;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
}

/**
 * Transcribe audio file using OpenAI Whisper
 */
export async function transcribeAudio(
  audioFilePath: string | Buffer,
  options: {
    language?: string;
    prompt?: string;
    responseFormat?: 'json' | 'text' | 'srt' | 'verbose_json' | 'vtt';
    temperature?: number;
  } = {}
): Promise<TranscriptionResult> {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error('Voice transcription agent is not configured. OpenAI API key required.');
  }

  try {
    // Read audio file if it's a path
    let audioBuffer: Buffer;
    let filename = 'audio.mp3';

    if (typeof audioFilePath === 'string') {
      // Check if it's a URL or file path
      if (audioFilePath.startsWith('http://') || audioFilePath.startsWith('https://')) {
        // Download the file
        const response = await fetch(audioFilePath);
        const arrayBuffer = await response.arrayBuffer();
        audioBuffer = Buffer.from(arrayBuffer);
        filename = path.basename(new URL(audioFilePath).pathname) || 'audio.mp3';
      } else {
        // Local file path
        audioBuffer = fs.readFileSync(audioFilePath);
        filename = path.basename(audioFilePath);
      }
    } else {
      audioBuffer = audioFilePath;
    }

    // Create a File object for OpenAI API
    // Convert Buffer to Uint8Array for File constructor
    const fileData = new Uint8Array(audioBuffer);
    const file = new File([fileData], filename, {
      type: getMimeType(filename),
    });

    const transcription = await client.audio.transcriptions.create({
      file: file,
      model: 'whisper-1',
      language: options.language,
      prompt: options.prompt,
      response_format: options.responseFormat || 'verbose_json',
      temperature: options.temperature || 0,
    });

    if (options.responseFormat === 'verbose_json' || options.responseFormat === 'json') {
      const result = transcription as any;
      return {
        text: result.text || '',
        language: result.language,
        duration: result.duration,
        segments: result.segments?.map((seg: any) => ({
          start: seg.start,
          end: seg.end,
          text: seg.text,
        })),
      };
    } else {
      return {
        text: typeof transcription === 'string' ? transcription : (transcription as any).text || '',
      };
    }
  } catch (error: any) {
    console.error('Error transcribing audio:', error);
    throw new Error(`Failed to transcribe audio: ${error.message || error}`);
  }
}

/**
 * Transcribe audio from base64 data
 */
export async function transcribeAudioFromBase64(
  base64Data: string,
  options: {
    mimeType?: string;
    language?: string;
    prompt?: string;
  } = {}
): Promise<TranscriptionResult> {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error('Voice transcription agent is not configured. OpenAI API key required.');
  }

  try {
    // Convert base64 to buffer
    const audioBuffer = Buffer.from(base64Data, 'base64');
    const mimeType = options.mimeType || 'audio/mpeg';
    const extension = getExtensionFromMimeType(mimeType);

    const file = new File([audioBuffer], `audio.${extension}`, {
      type: mimeType,
    });

    const transcription = await client.audio.transcriptions.create({
      file: file,
      model: 'whisper-1',
      language: options.language,
      prompt: options.prompt,
      response_format: 'verbose_json',
      temperature: 0,
    });

    const result = transcription as any;
    return {
      text: result.text,
      language: result.language,
      duration: result.duration,
      segments: result.segments?.map((seg: any) => ({
        start: seg.start,
        end: seg.end,
        text: seg.text,
      })),
    };
  } catch (error: any) {
    console.error('Error transcribing audio from base64:', error);
    throw new Error(`Failed to transcribe audio: ${error.message || error}`);
  }
}

/**
 * Get MIME type from filename
 */
function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.mp4': 'audio/mp4',
    '.mpeg': 'audio/mpeg',
    '.mpga': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.wav': 'audio/wav',
    '.webm': 'audio/webm',
  };
  return mimeTypes[ext] || 'audio/mpeg';
}

/**
 * Get file extension from MIME type
 */
function getExtensionFromMimeType(mimeType: string): string {
  const extensions: Record<string, string> = {
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/wav': 'wav',
    'audio/webm': 'webm',
  };
  return extensions[mimeType] || 'mp3';
}

/**
 * Check if voice transcription is configured
 */
export function isVoiceTranscriptionConfigured(): boolean {
  return isAgentEnabled('voice-transcription');
}

