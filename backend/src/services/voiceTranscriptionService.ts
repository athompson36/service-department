/**
 * Voice Transcription Service
 * 
 * Handles voice note transcription using Apple Speech Recognition with ChatGPT verification
 * Falls back to OpenAI Whisper API for non-Apple devices or when Apple transcription is unavailable
 */

import OpenAI from 'openai';
import { isAgentEnabled, getAgentApiKey } from './aiAgentService';
import { getAgentConfig } from '../config/aiAgents';
import { executeAgentTask } from './aiAgentService';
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
 * Verify and improve transcription using ChatGPT
 * This function takes text from Apple's built-in speech recognition and:
 * 1. Verifies accuracy
 * 2. Corrects any obvious errors
 * 3. Improves formatting and punctuation
 * 4. Handles technical terminology
 */
export async function verifyTranscriptionWithChatGPT(
  text: string,
  options: {
    language?: string;
    context?: string; // Additional context about what was being discussed
  } = {}
): Promise<TranscriptionResult> {
  try {
    // Use email-ai agent (gpt-4o-mini) for verification since it's cost-effective
    const verificationPrompt = `You are a transcription verification assistant. Your task is to review and improve a text transcription that was generated by Apple's built-in speech recognition.

Original transcription:
"${text}"

${options.context ? `Context: ${options.context}` : ''}

Please:
1. Verify the accuracy of the transcription
2. Correct any obvious errors (homophones, misheard words, etc.)
3. Improve punctuation and capitalization
4. Preserve the original meaning and tone
5. Handle technical terminology correctly (electrical, construction, etc.)
6. Keep the text natural and conversational

Return ONLY the corrected transcription text, without any additional commentary or explanation.`;

    const verifiedText = await executeAgentTask({
      agentId: 'email-ai',
      messages: [
        {
          role: 'user',
          content: verificationPrompt,
        },
      ],
    });

    return {
      text: verifiedText.trim(),
      language: options.language || 'en',
    };
  } catch (error: any) {
    console.error('Error verifying transcription with ChatGPT:', error);
    // If verification fails, return the original text
    return {
      text: text,
      language: options.language || 'en',
    };
  }
}

/**
 * Transcribe text (from Apple Speech Recognition) with ChatGPT verification
 * This is the new primary method for iOS devices
 */
export async function transcribeText(
  text: string,
  options: {
    language?: string;
    context?: string;
    verify?: boolean; // Whether to verify with ChatGPT (default: true)
  } = {}
): Promise<TranscriptionResult> {
  const shouldVerify = options.verify !== false; // Default to true

  if (shouldVerify) {
    return await verifyTranscriptionWithChatGPT(text, {
      language: options.language,
      context: options.context,
    });
  }

  // Return as-is if verification is disabled
  return {
    text: text,
    language: options.language || 'en',
  };
}

/**
 * Check if voice transcription is configured
 */
export function isVoiceTranscriptionConfigured(): boolean {
  // Transcription is always available now (either Apple + ChatGPT or Whisper fallback)
  return true;
}

