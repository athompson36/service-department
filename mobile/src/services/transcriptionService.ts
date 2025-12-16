/**
 * Transcription Service
 * API functions for transcription and OCR
 */

import apiClient from '../config/api';
import { ApiResponse } from '../types';

export interface BusinessCardData {
  name?: string;
  company?: string;
  title?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  address?: string;
  website?: string;
  notes?: string;
}

export interface OCRResult {
  text: string;
  confidence: number;
}

export interface TranscriptionResult {
  text: string;
  language?: string;
  duration?: number;
  words?: Array<{
    word: string;
    start: number;
    end: number;
  }>;
}

export const transcriptionService = {
  /**
   * Transcribe audio file
   */
  async transcribeAudio(
    audioUri: string,
    options?: {
      language?: string;
      prompt?: string;
      responseFormat?: string;
      temperature?: number;
    }
  ): Promise<TranscriptionResult> {
    const formData = new FormData();
    
    // @ts-ignore - FormData types don't match exactly
    formData.append('audio', {
      uri: audioUri,
      type: 'audio/m4a',
      name: `recording_${Date.now()}.m4a`,
    } as any);

    if (options?.language) {
      formData.append('language', options.language);
    }
    if (options?.prompt) {
      formData.append('prompt', options.prompt);
    }
    if (options?.responseFormat) {
      formData.append('responseFormat', options.responseFormat);
    }
    if (options?.temperature !== undefined) {
      formData.append('temperature', options.temperature.toString());
    }

    const response = await apiClient.post<ApiResponse<TranscriptionResult>>(
      '/transcription/audio',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data.data;
  },
  /**
   * Extract business card data from image
   */
  async extractBusinessCardData(imageUri: string): Promise<BusinessCardData> {
    const formData = new FormData();
    
    // @ts-ignore - FormData types don't match exactly
    formData.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `business_card_${Date.now()}.jpg`,
    } as any);

    const response = await apiClient.post<ApiResponse<BusinessCardData>>(
      '/transcription/business-card',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data.data;
  },

  /**
   * Extract text from image using OCR
   */
  async extractTextFromImage(
    imageUri: string,
    options?: {
      prompt?: string;
      detail?: 'low' | 'high' | 'auto';
    }
  ): Promise<OCRResult> {
    const formData = new FormData();
    
    // @ts-ignore - FormData types don't match exactly
    formData.append('image', {
      uri: imageUri,
      type: 'image/jpeg',
      name: `ocr_${Date.now()}.jpg`,
    } as any);

    if (options?.prompt) {
      formData.append('prompt', options.prompt);
    }
    if (options?.detail) {
      formData.append('detail', options.detail);
    }

    const response = await apiClient.post<ApiResponse<OCRResult>>(
      '/transcription/ocr',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return response.data.data;
  },

  /**
   * Transcribe text using Apple Speech Recognition with ChatGPT verification
   * This is the new primary method for iOS devices
   */
  async transcribeText(
    text: string,
    options?: {
      language?: string;
      context?: string;
      verify?: boolean;
    }
  ): Promise<TranscriptionResult> {
    const response = await apiClient.post<ApiResponse<TranscriptionResult>>(
      '/transcription/text',
      {
        text,
        language: options?.language,
        context: options?.context,
        verify: options?.verify !== false, // Default to true
      }
    );

    return response.data.data;
  },

  /**
   * Analyze job images for materials and work scope
   */
  async analyzeJobImages(imageUrls: string[]): Promise<{
    materials: Array<{ partName: string; quantity?: number; notes?: string }>;
    observations: string[];
    workScope?: string;
    estimatedDifficulty?: 'low' | 'medium' | 'high';
  }> {
    const response = await apiClient.post<ApiResponse<{
      materials: Array<{ partName: string; quantity?: number; notes?: string }>;
      observations: string[];
      workScope?: string;
      estimatedDifficulty?: 'low' | 'medium' | 'high';
    }>>('/transcription/images/analyze', {
      imageUrls,
    });

    return response.data.data;
  },
};

