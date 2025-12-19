/**
 * Enhanced Validation Utilities
 * Provides real-time validation with better error messages
 */

import { validateEmail, validatePhone, validateRequired, validateNumber, validateDate } from './validation';

/**
 * Real-time validation wrapper
 * Returns validation result that can be used for real-time feedback
 */
export function validateField(value, rules) {
  for (const rule of rules) {
    const result = rule(value);
    if (!result.valid) {
      return result;
    }
  }
  return { valid: true };
}

/**
 * Create validation rule with custom error message
 */
export function createValidationRule(validator, errorMessage) {
  return (value) => {
    const result = validator(value);
    if (!result.valid) {
      return { valid: false, error: errorMessage || result.error };
    }
    return { valid: true };
  };
}

/**
 * Validate email with better error messages
 */
export function validateEmailEnhanced(email, options = {}) {
  const { required = false } = options;
  
  if (!email || email.trim() === '') {
    if (required) {
      return { valid: false, error: 'Email is required' };
    }
    return { valid: true };
  }
  
  const emailResult = validateEmail(email);
  if (!emailResult.valid) {
    return { valid: false, error: 'Please enter a valid email address' };
  }
  
  return { valid: true };
}

/**
 * Validate phone with better error messages
 */
export function validatePhoneEnhanced(phone, options = {}) {
  const { required = false } = options;
  
  if (!phone || phone.trim() === '') {
    if (required) {
      return { valid: false, error: 'Phone number is required' };
    }
    return { valid: true };
  }
  
  const phoneResult = validatePhone(phone);
  if (!phoneResult.valid) {
    return { valid: false, error: 'Please enter a valid phone number (e.g., (555) 123-4567)' };
  }
  
  return { valid: true };
}

/**
 * Validate URL
 */
export function validateURL(url, options = {}) {
  const { required = false } = options;
  
  if (!url || url.trim() === '') {
    if (required) {
      return { valid: false, error: 'URL is required' };
    }
    return { valid: true };
  }
  
  try {
    new URL(url);
    return { valid: true };
  } catch {
    return { valid: false, error: 'Please enter a valid URL (e.g., https://example.com)' };
  }
}

/**
 * Validate postal code (US format)
 */
export function validatePostalCode(postalCode, options = {}) {
  const { required = false } = options;
  
  if (!postalCode || postalCode.trim() === '') {
    if (required) {
      return { valid: false, error: 'Postal code is required' };
    }
    return { valid: true };
  }
  
  // US ZIP code format: 12345 or 12345-6789
  const zipRegex = /^\d{5}(-\d{4})?$/;
  if (!zipRegex.test(postalCode.trim())) {
    return { valid: false, error: 'Please enter a valid ZIP code (e.g., 12345 or 12345-6789)' };
  }
  
  return { valid: true };
}

/**
 * Validate state code (US states)
 */
export function validateStateCode(state, options = {}) {
  const { required = false } = options;
  
  if (!state || state.trim() === '') {
    if (required) {
      return { valid: false, error: 'State is required' };
    }
    return { valid: true };
  }
  
  const usStates = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
  ];
  
  if (!usStates.includes(state.trim().toUpperCase())) {
    return { valid: false, error: 'Please enter a valid US state code (e.g., CA, NY, TX)' };
  }
  
  return { valid: true };
}

/**
 * Validate minimum length
 */
export function validateMinLength(value, minLength, fieldName = 'Field') {
  if (!value || value.length < minLength) {
    return { 
      valid: false, 
      error: `${fieldName} must be at least ${minLength} characters` 
    };
  }
  return { valid: true };
}

/**
 * Validate maximum length
 */
export function validateMaxLength(value, maxLength, fieldName = 'Field') {
  if (value && value.length > maxLength) {
    return { 
      valid: false, 
      error: `${fieldName} must be no more than ${maxLength} characters` 
    };
  }
  return { valid: true };
}

/**
 * Validate pattern (regex)
 */
export function validatePattern(value, pattern, errorMessage) {
  if (!value || value.trim() === '') {
    return { valid: true };
  }
  
  const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
  if (!regex.test(value)) {
    return { valid: false, error: errorMessage || 'Invalid format' };
  }
  
  return { valid: true };
}

/**
 * Validate file upload
 */
export function validateFile(file, options = {}) {
  const {
    maxSize = 10 * 1024 * 1024, // 10MB default
    allowedTypes = [],
    required = false,
  } = options;
  
  if (!file) {
    if (required) {
      return { valid: false, error: 'File is required' };
    }
    return { valid: true };
  }
  
  // Check file size
  if (file.size > maxSize) {
    const maxSizeMB = (maxSize / 1024 / 1024).toFixed(1);
    return { valid: false, error: `File size must be less than ${maxSizeMB}MB` };
  }
  
  // Check file type
  if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
    return { valid: false, error: `File type not allowed. Allowed types: ${allowedTypes.join(', ')}` };
  }
  
  return { valid: true };
}

/**
 * Combine multiple validation rules
 */
export function combineRules(...rules) {
  return (value) => {
    for (const rule of rules) {
      const result = rule(value);
      if (!result.valid) {
        return result;
      }
    }
    return { valid: true };
  };
}

