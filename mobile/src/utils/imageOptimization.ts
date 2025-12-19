/**
 * Image Optimization Utilities
 * Compress and optimize images before upload
 */

import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

// Conditionally import expo-image-manipulator if available
let manipulateAsync: any = null;
let SaveFormat: any = null;

try {
  const imageManipulator = require('expo-image-manipulator');
  manipulateAsync = imageManipulator.manipulateAsync;
  SaveFormat = imageManipulator.SaveFormat;
} catch (error) {
  console.warn('expo-image-manipulator not available, using basic optimization');
}

export interface ImageOptimizationOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0-1
  compressFormat?: 'jpeg' | 'png';
  maxFileSize?: number; // in bytes
}

const DEFAULT_OPTIONS: Required<ImageOptimizationOptions> = {
  maxWidth: 1920,
  maxHeight: 1920,
  quality: 0.8,
  compressFormat: 'jpeg',
  maxFileSize: 2 * 1024 * 1024, // 2MB
};

/**
 * Optimize image before upload
 * @param imageUri - Original image URI
 * @param options - Optimization options
 * @returns Optimized image URI
 */
export async function optimizeImage(
  imageUri: string,
  options: ImageOptimizationOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  try {
    // Get image dimensions
    const imageInfo = await ImagePicker.getMediaLibraryPermissionsAsync();
    
    // Resize if needed (only if expo-image-manipulator is available)
    let manipulatedUri = imageUri;

    if (manipulateAsync && SaveFormat) {
      try {
        const manipulated = await manipulateAsync(
          imageUri,
          [
            {
              resize: {
                width: opts.maxWidth,
                height: opts.maxHeight,
              },
            },
          ],
          {
            compress: opts.quality,
            format: opts.compressFormat === 'jpeg' ? SaveFormat.JPEG : SaveFormat.PNG,
          }
        );

        manipulatedUri = manipulated.uri;
      } catch (error) {
        console.warn('Image manipulation failed, using original:', error);
        // Fall back to original image
      }
    } else {
      // Without expo-image-manipulator, we rely on ImagePicker quality settings
      // which are already applied when taking/picking the image
      console.log('Image optimization limited - expo-image-manipulator not available');
    }

    // Check file size and compress further if needed
    // Note: Getting file size requires additional library or backend check
    // For now, we'll use the manipulated image

    return manipulatedUri;
  } catch (error) {
    console.error('Error optimizing image:', error);
    // Return original if optimization fails
    return imageUri;
  }
}

/**
 * Optimize multiple images
 * @param imageUris - Array of image URIs
 * @param options - Optimization options
 * @returns Array of optimized image URIs
 */
export async function optimizeImages(
  imageUris: string[],
  options: ImageOptimizationOptions = {}
): Promise<string[]> {
  const optimized: string[] = [];

  for (const uri of imageUris) {
    try {
      const optimizedUri = await optimizeImage(uri, options);
      optimized.push(optimizedUri);
    } catch (error) {
      console.error(`Error optimizing image ${uri}:`, error);
      // Include original if optimization fails
      optimized.push(uri);
    }
  }

  return optimized;
}

/**
 * Get optimal image quality based on file size
 * @param estimatedSize - Estimated file size in bytes
 * @returns Quality value (0-1)
 */
export function getOptimalQuality(estimatedSize: number): number {
  const maxSize = 2 * 1024 * 1024; // 2MB target

  if (estimatedSize <= maxSize) {
    return 0.9; // High quality for small images
  } else if (estimatedSize <= 5 * 1024 * 1024) {
    return 0.7; // Medium quality
  } else {
    return 0.5; // Lower quality for large images
  }
}

/**
 * Calculate optimal dimensions to maintain aspect ratio
 * @param originalWidth - Original image width
 * @param originalHeight - Original image height
 * @param maxWidth - Maximum width
 * @param maxHeight - Maximum height
 * @returns Optimized dimensions
 */
export function calculateOptimalDimensions(
  originalWidth: number,
  originalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const aspectRatio = originalWidth / originalHeight;

  let width = originalWidth;
  let height = originalHeight;

  if (width > maxWidth) {
    width = maxWidth;
    height = width / aspectRatio;
  }

  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspectRatio;
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * Get image metadata (requires expo-image-manipulator or similar)
 * @param imageUri - Image URI
 * @returns Image metadata
 */
export async function getImageMetadata(imageUri: string): Promise<{
  width: number;
  height: number;
  fileSize?: number;
}> {
  // This would require additional library or native module
  // For now, return placeholder
  return {
    width: 1920,
    height: 1080,
  };
}

