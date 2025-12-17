/**
 * Centralized Error Handler
 * Provides consistent error handling across the application
 */

import { notificationService } from './notificationService';

/**
 * Extract error message from various error formats
 */
export function extractErrorMessage(error) {
  if (!error) return 'An unknown error occurred';
  
  // Axios error format
  if (error.response) {
    return error.response.data?.error?.message 
      || error.response.data?.message 
      || error.response.statusText 
      || `HTTP ${error.response.status}`;
  }
  
  // Standard Error object
  if (error.message) {
    return error.message;
  }
  
  // String error
  if (typeof error === 'string') {
    return error;
  }
  
  // Fallback
  return 'An unknown error occurred';
}

/**
 * Handle API errors consistently
 */
export function handleApiError(error, context = 'Operation') {
  const message = extractErrorMessage(error);
  const fullMessage = `${context} failed: ${message}`;
  
  // Log error for debugging (only in development)
  if (process.env.NODE_ENV === 'development') {
    console.error(`[${context}] Error:`, error);
  }
  
  // Show user-friendly notification
  notificationService.error(fullMessage);
  
  return { error: message, fullError: error };
}

/**
 * Handle async operations with error handling
 */
export async function handleAsync(operation, context = 'Operation') {
  try {
    const result = await operation();
    return { success: true, data: result };
  } catch (error) {
    return handleApiError(error, context);
  }
}

/**
 * Error handler for React components
 */
export function useErrorHandler() {
  const handleError = (error, context = 'Operation') => {
    return handleApiError(error, context);
  };
  
  const handleAsync = async (operation, context = 'Operation') => {
    try {
      const result = await operation();
      return { success: true, data: result };
    } catch (error) {
      handleError(error, context);
      return { success: false, error };
    }
  };
  
  return { handleError, handleAsync };
}

