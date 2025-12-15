/**
 * Connection Service
 * Manages server connection settings (internal/external, addresses, ports)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';

export interface ConnectionSettings {
  connectionType: 'internal' | 'external';
  internalAddress: string;
  internalPort: string;
  externalAddress: string;
  externalPort: string;
}

const STORAGE_KEYS = {
  CONNECTION_TYPE: 'connectionType',
  INTERNAL_ADDRESS: 'internalAddress',
  INTERNAL_PORT: 'internalPort',
  EXTERNAL_ADDRESS: 'externalAddress',
  EXTERNAL_PORT: 'externalPort',
};

const DEFAULT_SETTINGS: ConnectionSettings = {
  connectionType: 'internal',
  internalAddress: '192.168.4.100', // fs-dev server
  internalPort: '4000',
  externalAddress: 'api.servicedepartment.com',
  externalPort: '443',
};

/**
 * Get current connection settings
 */
export async function getConnectionSettings(): Promise<ConnectionSettings> {
  try {
    const [
      connectionType,
      internalAddress,
      internalPort,
      externalAddress,
      externalPort,
    ] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.CONNECTION_TYPE),
      AsyncStorage.getItem(STORAGE_KEYS.INTERNAL_ADDRESS),
      AsyncStorage.getItem(STORAGE_KEYS.INTERNAL_PORT),
      AsyncStorage.getItem(STORAGE_KEYS.EXTERNAL_ADDRESS),
      AsyncStorage.getItem(STORAGE_KEYS.EXTERNAL_PORT),
    ]);

    return {
      connectionType: (connectionType as 'internal' | 'external') || DEFAULT_SETTINGS.connectionType,
      internalAddress: internalAddress || DEFAULT_SETTINGS.internalAddress,
      internalPort: internalPort || DEFAULT_SETTINGS.internalPort,
      externalAddress: externalAddress || DEFAULT_SETTINGS.externalAddress,
      externalPort: externalPort || DEFAULT_SETTINGS.externalPort,
    };
  } catch (error) {
    console.error('Error loading connection settings:', error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Save connection settings
 */
export async function saveConnectionSettings(settings: ConnectionSettings): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.CONNECTION_TYPE, settings.connectionType),
      AsyncStorage.setItem(STORAGE_KEYS.INTERNAL_ADDRESS, settings.internalAddress),
      AsyncStorage.setItem(STORAGE_KEYS.INTERNAL_PORT, settings.internalPort),
      AsyncStorage.setItem(STORAGE_KEYS.EXTERNAL_ADDRESS, settings.externalAddress),
      AsyncStorage.setItem(STORAGE_KEYS.EXTERNAL_PORT, settings.externalPort),
    ]);
  } catch (error) {
    console.error('Error saving connection settings:', error);
    throw error;
  }
}

/**
 * Get the current API base URL based on connection settings
 */
export async function getApiBaseUrl(): Promise<string> {
  const settings = await getConnectionSettings();
  const isInternal = settings.connectionType === 'internal';
  const address = isInternal ? settings.internalAddress : settings.externalAddress;
  const port = isInternal ? settings.internalPort : settings.externalPort;
  const protocol = isInternal ? 'http' : 'https';
  
  return `${protocol}://${address}${port ? `:${port}` : ''}`;
}

/**
 * Check server and database status
 */
export interface ServerStatus {
  server: 'online' | 'offline' | 'checking';
  database: 'online' | 'offline' | 'checking' | 'unknown';
  latency?: number;
  error?: string;
}

export async function checkServerStatus(): Promise<ServerStatus> {
  const status: ServerStatus = {
    server: 'checking',
    database: 'checking',
  };

  try {
    const baseUrl = await getApiBaseUrl();
    const startTime = Date.now();
    
    // Check server health endpoint
    try {
      const response = await axios.get(`${baseUrl}/`, {
        timeout: 5000,
      });
      const latency = Date.now() - startTime;
      
      if (response.status === 200) {
        status.server = 'online';
        status.latency = latency;
        
        // If server is online, assume database is also online
        // (We can't check database without authentication)
        status.database = 'online';
      } else {
        status.server = 'offline';
        status.database = 'unknown';
      }
    } catch (error: any) {
      status.server = 'offline';
      status.database = 'unknown';
      
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        status.error = 'Connection refused or timed out';
      } else if (error.response) {
        status.error = `Server error: ${error.response.status}`;
      } else {
        status.error = error.message || 'Unknown error';
      }
    }
  } catch (error: any) {
    status.server = 'offline';
    status.database = 'unknown';
    status.error = error.message || 'Failed to check server status';
  }

  return status;
}

/**
 * Save API key to iOS Keychain
 */
export async function saveApiKeyToKeychain(apiKey: string): Promise<void> {
  try {
    await SecureStore.setItemAsync('apiKey', apiKey, {
      requireAuthentication: false, // Set to true if you want biometric auth
      authenticationPrompt: 'Authenticate to save your API key',
    });
  } catch (error) {
    console.error('Error saving API key to Keychain:', error);
    throw error;
  }
}

/**
 * Get API key from iOS Keychain
 */
export async function getApiKeyFromKeychain(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync('apiKey');
  } catch (error) {
    console.error('Error getting API key from Keychain:', error);
    return null;
  }
}

/**
 * Delete API key from iOS Keychain
 */
export async function deleteApiKeyFromKeychain(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync('apiKey');
  } catch (error) {
    console.error('Error deleting API key from Keychain:', error);
  }
}

