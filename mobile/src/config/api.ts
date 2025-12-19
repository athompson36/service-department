/**
 * API Configuration
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { offlineErrorHandler } from '../services/offlineErrorHandler';
import { offlineService } from '../services/offlineService';

// Default base URL (fallback)
const DEFAULT_BASE_URL = __DEV__ 
  ? 'http://192.168.4.187:4000' // Development server
  : 'https://api.servicedepartment.com'; // Production server

// Create axios instance with default base URL
export const apiClient = axios.create({
  baseURL: `${DEFAULT_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Track if base URL has been initialized
let baseUrlInitialized = false;

// Update base URL when connection settings change
export async function updateApiBaseUrl(): Promise<void> {
  try {
    const { getApiBaseUrl } = await import('../services/connectionService');
    const baseUrl = await getApiBaseUrl();
    apiClient.defaults.baseURL = `${baseUrl}/api/v1`;
    baseUrlInitialized = true;
    console.log('[API] Base URL updated to:', apiClient.defaults.baseURL);
  } catch (error) {
    console.error('[API] Error updating base URL, using default:', error);
    // Keep default base URL if connection service fails
    apiClient.defaults.baseURL = `${DEFAULT_BASE_URL}/api/v1`;
    baseUrlInitialized = true;
  }
}

// Initialize base URL on import (non-blocking)
updateApiBaseUrl().catch((error) => {
  console.error('[API] Failed to initialize base URL:', error);
  baseUrlInitialized = true; // Mark as initialized even on error to use default
});

// Add request interceptor to include API key and ensure base URL is set
apiClient.interceptors.request.use(
  async (config) => {
    // Ensure base URL is initialized
    if (!baseUrlInitialized) {
      await updateApiBaseUrl();
    }
    
    // Ensure headers object exists
    if (!config.headers) {
      config.headers = {};
    }
    
    // Check AsyncStorage first, then Keychain
    let apiKey = await AsyncStorage.getItem('apiKey');
    
    if (!apiKey) {
      try {
        const { getApiKeyFromKeychain } = await import('../services/connectionService');
        apiKey = await getApiKeyFromKeychain();
        if (apiKey) {
          // Sync to AsyncStorage for backward compatibility
          await AsyncStorage.setItem('apiKey', apiKey);
        }
      } catch (error) {
        // Keychain not available, continue without it
      }
    }
    
    // Validate and set API key
    if (apiKey) {
      // Basic format validation
      if (apiKey.startsWith('tsd_') && apiKey.length >= 64) {
        config.headers.Authorization = `Bearer ${apiKey}`;
      } else {
        // Invalid format - clear it
        await AsyncStorage.removeItem('apiKey');
        try {
          const { deleteApiKeyFromKeychain } = await import('../services/connectionService');
          await deleteApiKeyFromKeychain();
        } catch (error) {
          // Ignore keychain errors
        }
      }
    }
    
    // Add timeout to request
    config.timeout = config.timeout || 10000; // 10 second default timeout
    
    // Log request for debugging (only in dev)
    if (__DEV__) {
      console.log('[API]', config.method?.toUpperCase(), config.url);
    }
    
    return config;
  },
  (error) => {
    console.error('[API] Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Handle 401 Unauthorized
    if (error.response?.status === 401) {
      // Unauthorized - clear stored API key from both AsyncStorage and Keychain
      await AsyncStorage.removeItem('apiKey');
      await AsyncStorage.removeItem('user');
      try {
        const { deleteApiKeyFromKeychain } = await import('../services/connectionService');
        await deleteApiKeyFromKeychain();
      } catch (keychainError) {
        // Keychain not available, continue
      }
    }

    // Handle offline/network errors
    const isOffline = offlineService.isOffline();
    const isNetworkError =
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      error.message === 'Network Error' ||
      error.message === 'Request timeout' ||
      !error.response;

    if (isOffline || isNetworkError) {
      // Queue error for retry when back online
      const requestConfig = error.config || {};
      const operation = `${requestConfig.method?.toUpperCase() || 'GET'} ${requestConfig.url || 'unknown'}`;
      
      await offlineErrorHandler.handleError(error, {
        operation,
        entity: requestConfig.entity,
        entityId: requestConfig.entityId,
      }, {
        maxRetries: 3,
        exponentialBackoff: true,
      });
    }

    return Promise.reject(error);
  }
);

export default apiClient;


