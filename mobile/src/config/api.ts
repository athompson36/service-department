/**
 * API Configuration
 */

import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Change this to your server URL
const API_BASE_URL = __DEV__ 
  ? 'http://192.168.4.187:4000' // Development server
  : 'https://api.servicedepartment.com'; // Production server

// Create axios instance
export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor to include API key
apiClient.interceptors.request.use(
  async (config) => {
    const apiKey = await AsyncStorage.getItem('apiKey');
    if (apiKey) {
      config.headers.Authorization = `Bearer ${apiKey}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Unauthorized - clear stored API key
      await AsyncStorage.removeItem('apiKey');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

export default apiClient;


