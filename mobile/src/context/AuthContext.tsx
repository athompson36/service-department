/**
 * Authentication Context
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import apiClient, { updateApiBaseUrl } from '../config/api';
import { getApiKeyFromKeychain } from '../services/connectionService';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  login: (apiKey: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      // Update API base URL from connection settings
      await updateApiBaseUrl();
      await checkAuth();
    } catch (error) {
      console.error('Auth initialization error:', error);
      setIsLoading(Boolean(false));
    }
  };

  const checkAuth = async () => {
    try {
      // Check AsyncStorage first, then Keychain
      let apiKey = await AsyncStorage.getItem('apiKey');
      if (!apiKey) {
        apiKey = await getApiKeyFromKeychain();
        if (apiKey) {
          // Sync to AsyncStorage for backward compatibility
          await AsyncStorage.setItem('apiKey', apiKey);
        }
      }
      
      if (apiKey) {
        await refreshUser();
      } else {
        // Clear any stale user data
        await AsyncStorage.removeItem('user');
        setUser(null);
      }
    } catch (error) {
      console.error('Auth check error:', error);
      setUser(null);
    } finally {
      setIsLoading(Boolean(false));
    }
  };

  const login = async (apiKey: string) => {
    try {
      // Validate API key format
      if (!apiKey || typeof apiKey !== 'string') {
        throw new Error('Invalid API key format');
      }

      if (!apiKey.startsWith('tsd_')) {
        throw new Error('API key must start with "tsd_"');
      }

      if (apiKey.length < 64) {
        throw new Error('API key is too short');
      }

      // Store API key
      await AsyncStorage.setItem('apiKey', apiKey);
      
      // Try to authenticate
      await refreshUser();
    } catch (error: any) {
      // Clear stored key on login failure
      await AsyncStorage.removeItem('apiKey');
      
      if (__DEV__) {
        console.error('Login error:', error);
      }
      
      // Provide user-friendly error messages
      if (error.message) {
        throw error;
      } else if (error.response?.status === 401) {
        throw new Error('Invalid API key. Please check your credentials.');
      } else if (error.response?.status === 429) {
        throw new Error('Too many login attempts. Please try again later.');
      } else {
        throw new Error('Login failed. Please check your connection and try again.');
      }
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('apiKey');
      await AsyncStorage.removeItem('user');
      // Also clear from Keychain
      try {
        const { deleteApiKeyFromKeychain } = await import('../services/connectionService');
        await deleteApiKeyFromKeychain();
      } catch (keychainError) {
        // Keychain not available, continue
      }
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const refreshUser = async (retryCount = 0): Promise<void> => {
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000; // 1 second base delay

    try {
      // Ensure API base URL is updated
      await updateApiBaseUrl();
      
      if (!apiClient.defaults.baseURL) {
        throw new Error('API base URL not configured');
      }

      const response = await Promise.race([
        apiClient.get('/users/me', {
          timeout: 10000, // 10 second timeout
        }),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout')), 10000);
        }),
      ]);

      const userData = response.data?.data;
      
      if (!userData) {
        throw new Error('Invalid response: missing user data');
      }

      // Ensure user data is properly formatted
      setUser({
        ...userData,
        // Ensure any boolean fields are actual booleans, not strings
        isActive: userData.isActive === true || userData.isActive === 'true',
      });
      await AsyncStorage.setItem('user', JSON.stringify(userData));
      
    } catch (error: any) {
      const isNetworkError = 
        error.code === 'ECONNABORTED' || 
        error.code === 'ETIMEDOUT' ||
        error.message === 'Network Error' ||
        error.message === 'Request timeout' ||
        !error.response;

      const isAuthError = error.response?.status === 401 || error.response?.status === 403;
      const isServerError = error.response?.status >= 500 && error.response?.status < 600;
      const isRateLimit = error.response?.status === 429;

      // Log error details (only in development)
      if (__DEV__) {
        console.error('[Auth] Error refreshing user:', {
          message: error.message,
          status: error.response?.status,
          isNetworkError,
          isAuthError,
          isServerError,
          isRateLimit,
          retryCount,
        });
      }

      // Handle authentication errors - clear credentials and logout
      if (isAuthError) {
        await logout();
        throw new Error('Authentication failed. Please log in again.');
      }

      // Handle rate limiting - wait and retry
      if (isRateLimit && retryCount < MAX_RETRIES) {
        const delay = RETRY_DELAY * Math.pow(2, retryCount); // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
        return refreshUser(retryCount + 1);
      }

      // Handle server errors - retry with exponential backoff
      if (isServerError && retryCount < MAX_RETRIES) {
        const delay = RETRY_DELAY * Math.pow(2, retryCount);
        await new Promise(resolve => setTimeout(resolve, delay));
        return refreshUser(retryCount + 1);
      }

      // Handle network errors - retry with exponential backoff
      if (isNetworkError && retryCount < MAX_RETRIES) {
        const delay = RETRY_DELAY * Math.pow(2, retryCount);
        await new Promise(resolve => setTimeout(resolve, delay));
        return refreshUser(retryCount + 1);
      }

      // Max retries exceeded or non-retryable error
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: Boolean(isLoading),
        isAuthenticated: Boolean(user),
        isAdmin: Boolean(user?.role === 'admin'),
        isStaff: Boolean(user?.role === 'staff' || user?.role === 'admin'),
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

