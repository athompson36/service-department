/**
 * Centralized Error Handler
 * Provides consistent error handling across the application
 * 
 * @module services/errorHandler
 * @description Utility functions for handling and displaying errors consistently.
 * Supports various error formats (Axios, standard Error, strings) and provides
 * user-friendly error messages.
 */

import { notificationService } from './notificationService';
import logger from './logger';

/**
 * Extract error message from various error formats
 * @param {Error|Object|string} error - The error to extract message from
 * @returns {string} Human-readable error message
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
 * Logs the error and shows a user-friendly notification
 * @param {Error|Object|string} error - The error to handle
 * @param {string} context - Context description for the operation (e.g., 'Loading customers')
 * @returns {Object} Object with error message and full error
 */
export function handleApiError(error, context = 'Operation') {
  const message = extractErrorMessage(error);
  const fullMessage = `${context} failed: ${message}`;
  
  // Log error using logger service
  logger.error(`[${context}] Error:`, error);
  
  // Show user-friendly notification
  notificationService.error(fullMessage);
  
  return { error: message, fullError: error };
}

/**
 * Handle async operations with error handling
 * Wraps an async operation in try/catch and handles errors
 * @param {Function} operation - Async function to execute
 * @param {string} context - Context description for the operation
 * @returns {Promise<Object>} Object with success flag and data/error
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
 * Error handler hook for React components
 * Provides error handling utilities for components
 * @returns {Object} Object with handleError and handleAsync functions
 * @example
 * const { handleError, handleAsync } = useErrorHandler();
 * await handleAsync(() => apiService.getCustomers(), 'Loading customers');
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

