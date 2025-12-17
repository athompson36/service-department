/**
 * Secure Storage Service
 * Uses Electron's safeStorage API for encrypted storage
 * Falls back to localStorage if safeStorage is not available
 */

/**
 * Store data securely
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
    console.error('Error storing secure item:', error);
    // Fallback to regular localStorage
    localStorage.setItem(key, value);
    return false;
  }
}

/**
 * Retrieve data securely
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
    console.error('Error retrieving secure item:', error);
    return localStorage.getItem(key);
  }
}

/**
 * Remove secure item
 */
export function removeSecureItem(key) {
  localStorage.removeItem(key);
}

/**
 * Check if secure storage is available
 */
export function isSecureStorageAvailable() {
  return !!window.electronAPI?.encryptString;
}

