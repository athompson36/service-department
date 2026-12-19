/**
 * Configuration Service
 * Centralizes application configuration including API URLs
 */

import { getSecureItem, setSecureItem } from './secureStorage';
import logger from './logger';

const log = logger.withContext('ConfigService');

const FALLBACK_API_BASE_URL = 'http://localhost:4000/api/v1';
const API_BASE_URL_KEY = 'admin_api_base_url';

function resolveDefaultApiBaseUrl() {
  if (
    typeof window !== 'undefined' &&
    !window.electronAPI &&
    window.location &&
    /^https?:$/i.test(window.location.protocol) &&
    window.location.origin &&
    window.location.port !== '4173'
  ) {
    return `${window.location.origin}/api/v1`;
  }
  return FALLBACK_API_BASE_URL;
}

class ConfigService {
  constructor() {
    this.apiBaseUrl = resolveDefaultApiBaseUrl();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;

    try {
      // Check user-saved URL first so custom settings persist across restarts
      const storedUrl = await getSecureItem(API_BASE_URL_KEY);
      if (storedUrl) {
        this.apiBaseUrl = storedUrl;
        log.debug('API base URL loaded from storage:', storedUrl);
        this.initialized = true;
        return;
      }

      // Otherwise fall back to Electron main-process configured URL
      if (typeof window !== 'undefined' && window.electronAPI?.getApiBaseUrl) {
        const electronUrl = await window.electronAPI.getApiBaseUrl();
        if (electronUrl) {
          this.apiBaseUrl = electronUrl;
          log.debug('API base URL loaded from Electron:', electronUrl);
          this.initialized = true;
          return;
        }
      }

      this.apiBaseUrl = resolveDefaultApiBaseUrl();
      log.debug('Using default API base URL:', this.apiBaseUrl);
    } catch (error) {
      log.error('Error initializing config service', error);
      this.apiBaseUrl = resolveDefaultApiBaseUrl();
    }

    this.initialized = true;
  }

  getApiBaseUrl() {
    return this.apiBaseUrl;
  }

  async setApiBaseUrl(url) {
    const normalized = (url || '').trim().replace(/\/+$/, '');
    this.apiBaseUrl = normalized || resolveDefaultApiBaseUrl();
    this.initialized = true;

    try {
      await setSecureItem(API_BASE_URL_KEY, this.apiBaseUrl);
      log.debug('API base URL saved:', this.apiBaseUrl);
      return true;
    } catch (error) {
      log.error('Error saving API base URL', error);
      try {
        localStorage.setItem(API_BASE_URL_KEY, this.apiBaseUrl);
      } catch (_e) {
        // Ignore storage quota errors
      }
      return false;
    }
  }

  getDefaultApiBaseUrl() {
    return resolveDefaultApiBaseUrl();
  }
}

export const configService = new ConfigService();
export default configService;
