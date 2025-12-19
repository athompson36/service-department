/**
 * Camera Utilities
 * Enhanced camera functionality with optimization
 */

import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';
import { optimizeImage, ImageOptimizationOptions } from './imageOptimization';

export interface CameraOptions {
  quality?: number;
  allowsEditing?: boolean;
  aspect?: [number, number];
  maxWidth?: number;
  maxHeight?: number;
  optimize?: boolean;
  optimizationOptions?: ImageOptimizationOptions;
}

const DEFAULT_CAMERA_OPTIONS: Required<CameraOptions> = {
  quality: 0.8,
  allowsEditing: true,
  aspect: [4, 3],
  maxWidth: 1920,
  maxHeight: 1920,
  optimize: true,
  optimizationOptions: {},
};

/**
 * Request camera and library permissions
 */
export async function requestCameraPermissions(): Promise<boolean> {
  try {
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    const { status: libraryStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (cameraStatus !== 'granted' || libraryStatus !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Camera and photo library permissions are required to take and upload photos.'
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error requesting camera permissions:', error);
    return false;
  }
}

/**
 * Take photo with camera
 * @param options - Camera options
 * @returns Photo URI or null
 */
export async function takePhoto(
  options: CameraOptions = {}
): Promise<string | null> {
  const hasPermission = await requestCameraPermissions();
  if (!hasPermission) {
    return null;
  }

  const opts = { ...DEFAULT_CAMERA_OPTIONS, ...options };

  try {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: opts.quality,
      allowsEditing: opts.allowsEditing,
      aspect: opts.aspect,
    });

    if (result.canceled || !result.assets[0]) {
      return null;
    }

    let imageUri = result.assets[0].uri;

    // Optimize image if requested
    if (opts.optimize) {
      imageUri = await optimizeImage(imageUri, {
        maxWidth: opts.maxWidth,
        maxHeight: opts.maxHeight,
        quality: opts.quality,
        ...opts.optimizationOptions,
      });
    }

    return imageUri;
  } catch (error) {
    console.error('Error taking photo:', error);
    Alert.alert('Error', 'Failed to take photo. Please try again.');
    return null;
  }
}

/**
 * Pick photo from library
 * @param options - Picker options
 * @param allowMultiple - Allow multiple selection
 * @returns Photo URI(s) or null
 */
export async function pickPhotoFromLibrary(
  options: CameraOptions = {},
  allowMultiple: boolean = false
): Promise<string | string[] | null> {
  const hasPermission = await requestCameraPermissions();
  if (!hasPermission) {
    return null;
  }

  const opts = { ...DEFAULT_CAMERA_OPTIONS, ...options };

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: allowMultiple,
      quality: opts.quality,
      allowsEditing: opts.allowsEditing && !allowMultiple, // Can't edit multiple
      aspect: opts.aspect && !allowMultiple ? opts.aspect : undefined,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const uris = result.assets.map(asset => asset.uri);

    // Optimize images if requested
    if (opts.optimize) {
      const optimizedUris = await Promise.all(
        uris.map(uri =>
          optimizeImage(uri, {
            maxWidth: opts.maxWidth,
            maxHeight: opts.maxHeight,
            quality: opts.quality,
            ...opts.optimizationOptions,
          })
        )
      );

      return allowMultiple ? optimizedUris : optimizedUris[0];
    }

    return allowMultiple ? uris : uris[0];
  } catch (error) {
    console.error('Error picking photo:', error);
    Alert.alert('Error', 'Failed to pick photo. Please try again.');
    return null;
  }
}

/**
 * Show camera/photo picker options
 * @param options - Camera options
 * @param allowMultiple - Allow multiple selection
 * @returns Photo URI(s) or null
 */
export async function showImagePicker(
  options: CameraOptions = {},
  allowMultiple: boolean = false
): Promise<string | string[] | null> {
  return new Promise((resolve) => {
    Alert.alert(
      'Select Photo',
      'Choose how you want to add a photo',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => resolve(null),
        },
        {
          text: 'Take Photo',
          onPress: async () => {
            const uri = await takePhoto(options);
            resolve(uri);
          },
        },
        {
          text: 'Choose from Library',
          onPress: async () => {
            const uri = await pickPhotoFromLibrary(options, allowMultiple);
            resolve(uri);
          },
        },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });
}

