/**
 * Authentication Context
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import apiClient from '../config/api';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (apiKey: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const apiKey = await AsyncStorage.getItem('apiKey');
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
      await AsyncStorage.setItem('apiKey', apiKey);
      await refreshUser();
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('apiKey');
      await AsyncStorage.removeItem('user');
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const refreshUser = async () => {
    try {
      const response = await apiClient.get('/users/me');
      const userData = response.data.data;
      // Ensure user data is properly formatted
      if (userData) {
        setUser({
          ...userData,
          // Ensure any boolean fields are actual booleans, not strings
          isActive: userData.isActive === true || userData.isActive === 'true',
        });
        await AsyncStorage.setItem('user', JSON.stringify(userData));
      }
    } catch (error: any) {
      if (error.response?.status === 401) {
        await logout();
      }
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

