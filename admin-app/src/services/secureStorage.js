/**
 * Secure Storage Service
 * Uses Electron's safeStorage API for encrypted storage
 * Falls back to localStorage if safeStorage is not available
 * 
 * @module services/secureStorage
 * @description Provides secure storage using Electron's safeStorage API when available.
 * Automatically encrypts sensitive data like API keys. Falls back to localStorage
 * if encryption is not available.
 * 
 * @example
 * import { setSecureItem, getSecureItem } from './services/secureStorage';
 * 
 * await setSecureItem('api_key', 'secret-key');
 * const key = await getSecureItem('api_key');
 */

/**
 * Store data securely
 * @param {string} key - Storage key
 * @param {string} value - Value to store (will be encrypted if safeStorage is available)
 * @returns {Promise<boolean>} True if stored successfully
 */
export async function setSecureItem(key, value) {
  try {
    // Try to use Electron's safeStorage if available
    if (window.electronAPI?.encryptString) {
      const encrypted = await window.electronAPI.encryptString(value);
      localStorage.setItem(key, encrypted);
      return true;
    }
    
    // Fallback to localStorage (not encrypted, but works)
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    // Fallback to regular localStorage
    localStorage.setItem(key, value);
    return false;
  }
}

/**
 * Retrieve data securely
 * @param {string} key - Storage key
 * @returns {Promise<string|null>} Decrypted value or null if not found
 */
export async function getSecureItem(key) {
  try {
    const value = localStorage.getItem(key);
    if (!value) return null;
    
    // Try to decrypt if encrypted
    if (window.electronAPI?.decryptString) {
      try {
        const decrypted = await window.electronAPI.decryptString(value);
        return decrypted;
      } catch (e) {
        // If decryption fails, might be unencrypted value
        return value;
      }
    }
    
    return value;
  } catch (error) {
    return localStorage.getItem(key);
  }
}

/**
 * Remove secure item
 * @param {string} key - Storage key to remove
 */
export function removeSecureItem(key) {
  localStorage.removeItem(key);
}

/**
 * Check if secure storage is available
 * @returns {boolean} True if Electron safeStorage is available
 */
export function isSecureStorageAvailable() {
  return !!window.electronAPI?.encryptString;
}

