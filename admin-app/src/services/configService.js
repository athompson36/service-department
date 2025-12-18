/**
 * Configuration Service
 * Centralizes application configuration including API URLs
 * 
 * @module services/configService
 * @description Manages application configuration with support for Electron API,
 * secure storage, and localStorage fallback. Handles API base URL configuration.
 * 
 * @example
 * import configService from './services/configService';
 * 
 * await configService.init();
 * const apiUrl = configService.getApiBaseUrl();
 * await configService.setApiBaseUrl('http://new-url.com/api');
 */

import { getSecureItem, setSecureItem } from './secureStorage';
import logger from './logger';

const log = logger.withContext('ConfigService');

// Default API base URL
const DEFAULT_API_BASE_URL = 'http://192.168.4.100:4000/api/v1';
const API_BASE_URL_KEY = 'admin_api_base_url';

class ConfigService {
  constructor() {
    this.apiBaseUrl = DEFAULT_API_BASE_URL;
    this.initialized = false;
  }

  /**
   * Initialize configuration
   * Loads stored API base URL from Electron, secure storage, or localStorage
   * @returns {Promise<void>}
   */
  async init() {
    if (this.initialized) return;

    try {
      // Try to get from Electron first
      if (window.electronAPI?.getApiBaseUrl) {
        const electronUrl = await window.electronAPI.getApiBaseUrl();
        if (electronUrl) {
          this.apiBaseUrl = electronUrl;
          log.debug('API base URL loaded from Electron:', electronUrl);
          this.initialized = true;
          return;
        }
      }

      // Try secure storage
      const storedUrl = await getSecureItem(API_BASE_URL_KEY);
      if (storedUrl) {
        this.apiBaseUrl = storedUrl;
        log.debug('API base URL loaded from secure storage:', storedUrl);
      } else {
        // Fallback to localStorage
        const fallbackUrl = localStorage.getItem(API_BASE_URL_KEY);
        if (fallbackUrl) {
          this.apiBaseUrl = fallbackUrl;
          log.debug('API base URL loaded from localStorage:', fallbackUrl);
        } else {
          log.debug('Using default API base URL:', this.apiBaseUrl);
        }
      }
    } catch (error) {
      log.error('Error initializing config service', error);
      // Use default on error
      this.apiBaseUrl = DEFAULT_API_BASE_URL;
    }

    this.initialized = true;
  }

  /**
   * Get API base URL
   * @returns {string} Current API base URL
   */
  getApiBaseUrl() {
    return this.apiBaseUrl;
  }

  /**
   * Set API base URL
   * Stores the URL in secure storage and localStorage
   * @param {string} url - The API base URL to set
   * @returns {Promise<boolean>} True if saved successfully
   */
  async setApiBaseUrl(url) {
    this.apiBaseUrl = url;
    
    try {
      // Store in secure storage
      await setSecureItem(API_BASE_URL_KEY, url);
      // Also store in localStorage as fallback
      localStorage.setItem(API_BASE_URL_KEY, url);
      log.debug('API base URL saved:', url);
      return true;
    } catch (error) {
      log.error('Error saving API base URL', error);
      // Fallback to localStorage
      localStorage.setItem(API_BASE_URL_KEY, url);
      return false;
    }
  }

  /**
   * Get default API base URL
   * @returns {string} Default API base URL
   */
  getDefaultApiBaseUrl() {
    return DEFAULT_API_BASE_URL;
  }
}

export const configService = new ConfigService();
export default configService;

