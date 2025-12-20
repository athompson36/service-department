/**
 * Enhanced Receipt OCR Service
 * Improved receipt processing with better error handling, retry logic, and confidence scoring
 */

import { logger } from '../utils/logger';
import { extractReceiptData, categorizeReceipt } from './receiptService';
import { retryWithBackoff } from '../utils/retry';
import * as fs from 'fs';

const ocrLogger = logger.withContext('EnhancedReceiptOCR');

export interface EnhancedOCRResult {
  success: boolean;
  confidence: number; // 0-100
  extractedData: any;
  categorization: any;
  ocrText: string;
  processingTime: number;
  retries: number;
  errors?: string[];
  warnings?: string[];
}

/**
 * Enhanced receipt processing with retry and confidence scoring
 */
export async function processReceiptEnhanced(
  filePath: string,
  options: {
    maxRetries?: number;
    minConfidence?: number;
    enableCategorization?: boolean;
  } = {}
): Promise<EnhancedOCRResult> {
  const startTime = Date.now();
  const maxRetries = options.maxRetries || 3;
  const minConfidence = options.minConfidence || 60;
  const enableCategorization = options.enableCategorization !== false;

  const result: EnhancedOCRResult = {
    success: false,
    confidence: 0,
    extractedData: null,
    categorization: null,
    ocrText: '',
    processingTime: 0,
    retries: 0,
    errors: [],
    warnings: [],
  };

  try {
    // Validate file exists
    if (!fs.existsSync(filePath)) {
      result.errors!.push('Receipt file not found');
      result.processingTime = Date.now() - startTime;
      return result;
    }

    // Check file size (max 10MB)
    const stats = fs.statSync(filePath);
    if (stats.size > 10 * 1024 * 1024) {
      result.errors!.push('Receipt file too large (max 10MB)');
      result.processingTime = Date.now() - startTime;
      return result;
    }

    // Extract receipt data with retry
    let extractedData: any = null;
    let ocrText = '';

    try {
      extractedData = await retryWithBackoff(
        async () => {
          return await extractReceiptData(filePath);
        },
        {
          maxRetries,
          initialDelay: 1000,
          maxDelay: 5000,
          onRetry: (attempt: any, error: any) => {
            ocrLogger.warn(`Receipt OCR retry attempt ${attempt}`, { error: error.message });
            result.retries++;
          },
        }
      );

      // Calculate confidence based on extracted data quality
      result.confidence = calculateConfidence(extractedData);
      result.extractedData = extractedData;

      // Generate OCR text for display
      ocrText = JSON.stringify(extractedData, null, 2);
      result.ocrText = ocrText;
    } catch (error: any) {
      result.errors!.push(`OCR extraction failed: ${error.message}`);
      ocrLogger.error('Receipt OCR extraction failed', error);
    }

    // Categorize receipt if enabled and data extracted
    if (enableCategorization && extractedData) {
      try {
        result.categorization = await retryWithBackoff(
          async () => {
            return await categorizeReceipt(extractedData);
          },
          {
            maxRetries: 2,
            initialDelay: 500,
            maxDelay: 2000,
          }
        );
      } catch (error: any) {
        result.warnings!.push(`Categorization failed: ${error.message}`);
        ocrLogger.warn('Receipt categorization failed', error);
      }
    }

    // Check if confidence meets minimum threshold
    if (result.confidence < minConfidence) {
      result.warnings!.push(`Low confidence score: ${result.confidence}% (minimum: ${minConfidence}%)`);
    }

    // Success if we have extracted data and confidence is acceptable
    result.success = extractedData !== null && result.confidence >= minConfidence;

    result.processingTime = Date.now() - startTime;
    return result;
  } catch (error: any) {
    result.errors!.push(`Processing failed: ${error.message}`);
    result.processingTime = Date.now() - startTime;
    ocrLogger.error('Enhanced receipt processing failed', error);
    return result;
  }
}

/**
 * Calculate confidence score based on extracted data quality
 */
function calculateConfidence(extractedData: any): number {
  if (!extractedData) {
    return 0;
  }

  let score = 0;
  let maxScore = 0;

  // Merchant name (20 points)
  maxScore += 20;
  if (extractedData.merchant && extractedData.merchant !== 'Unknown') {
    score += 20;
  } else if (extractedData.merchant) {
    score += 10; // Partial credit for "Unknown"
  }

  // Date (20 points)
  maxScore += 20;
  if (extractedData.date) {
    score += 20;
  }

  // Total amount (30 points - most important)
  maxScore += 30;
  if (extractedData.total && typeof extractedData.total === 'number' && extractedData.total > 0) {
    score += 30;
  } else if (extractedData.total) {
    score += 15; // Partial credit if present but invalid
  }

  // Items array (15 points)
  maxScore += 15;
  if (extractedData.items && Array.isArray(extractedData.items) && extractedData.items.length > 0) {
    score += 15;
  } else if (extractedData.items) {
    score += 7; // Partial credit
  }

  // Receipt number (10 points)
  maxScore += 10;
  if (extractedData.receiptNumber) {
    score += 10;
  }

  // Payment method (5 points)
  maxScore += 5;
  if (extractedData.paymentMethod) {
    score += 5;
  }

  return Math.round((score / maxScore) * 100);
}

/**
 * Batch process multiple receipts
 */
export async function batchProcessReceipts(
  filePaths: string[],
  options: {
    maxRetries?: number;
    minConfidence?: number;
    concurrency?: number;
  } = {}
): Promise<Array<{ filePath: string; result: EnhancedOCRResult }>> {
  const concurrency = options.concurrency || 3;
  const results: Array<{ filePath: string; result: EnhancedOCRResult }> = [];

  // Process in batches
  for (let i = 0; i < filePaths.length; i += concurrency) {
    const batch = filePaths.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(async (filePath) => {
        const result = await processReceiptEnhanced(filePath, options);
        return { filePath, result };
      })
    );
    results.push(...batchResults);
  }

  return results;
}

