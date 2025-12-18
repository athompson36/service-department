/**
 * Validation Utilities
 * Client-side form validation helpers
 */

/**
 * Validate email address
 */
export function validateEmail(email) {
  if (!email) return { valid: false, error: 'Email is required' };
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, error: 'Invalid email format' };
  }
  return { valid: true };
}

/**
 * Validate required field
 */
export function validateRequired(value, fieldName = 'Field') {
  if (!value || (typeof value === 'string' && value.trim() === '')) {
    return { valid: false, error: `${fieldName} is required` };
  }
  return { valid: true };
}

/**
 * Validate number
 */
export function validateNumber(value, options = {}) {
  const { min, max, required = true } = options;
  
  if (!value && !required) {
    return { valid: true };
  }
  
  if (!value && required) {
    return { valid: false, error: 'Number is required' };
  }
  
  const num = Number(value);
  if (isNaN(num)) {
    return { valid: false, error: 'Must be a valid number' };
  }
  
  if (min !== undefined && num < min) {
    return { valid: false, error: `Must be at least ${min}` };
  }
  
  if (max !== undefined && num > max) {
    return { valid: false, error: `Must be at most ${max}` };
  }
  
  return { valid: true };
}

/**
 * Validate phone number (basic)
 */
export function validatePhone(phone) {
  if (!phone) return { valid: false, error: 'Phone number is required' };
  const phoneRegex = /^[\d\s\-\(\)\+]+$/;
  if (!phoneRegex.test(phone) || phone.replace(/\D/g, '').length < 10) {
    return { valid: false, error: 'Invalid phone number format' };
  }
  return { valid: true };
}

/**
 * Validate URL
 */
export function validateURL(url) {
  if (!url) return { valid: false, error: 'URL is required' };
  try {
    new URL(url);
    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}

/**
 * Validate date
 * @param {string|Date} date - Date value to validate
 * @param {Object} options - Validation options
 * @param {string|Date} [options.min] - Minimum date
 * @param {string|Date} [options.max] - Maximum date
 * @param {boolean} [options.required=true] - Whether date is required
 * @returns {Object} Validation result with valid flag and optional error message
 */
export function validateDate(date, options = {}) {
  const { min, max, required = true } = options;
  
  if (!date && !required) {
    return { valid: true };
  }
  
  if (!date && required) {
    return { valid: false, error: 'Date is required' };
  }
  
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return { valid: false, error: 'Invalid date format' };
  }
  
  if (min) {
    const minDate = new Date(min);
    if (dateObj < minDate) {
      return { valid: false, error: `Date must be after ${minDate.toLocaleDateString()}` };
    }
  }
  
  if (max) {
    const maxDate = new Date(max);
    if (dateObj > maxDate) {
      return { valid: false, error: `Date must be before ${maxDate.toLocaleDateString()}` };
    }
  }
  
  return { valid: true };
}

/**
 * Validate form object
 */
export function validateForm(formData, schema) {
  const errors = {};
  let isValid = true;
  
  for (const [field, rules] of Object.entries(schema)) {
    const value = formData[field];
    
    for (const rule of rules) {
      const result = rule(value, field);
      if (!result.valid) {
        errors[field] = result.error;
        isValid = false;
        break; // Stop at first error for this field
      }
    }
  }
  
  return { valid: isValid, errors };
}

/**
 * Create validation rule
 */
export function createRule(validator, errorMessage) {
  return (value, fieldName) => {
    const result = validator(value);
    if (!result) {
      return { valid: false, error: errorMessage || `${fieldName} is invalid` };
    }
    return { valid: true };
  };
}

