/**
 * Input Validation Utilities
 * 
 * Provides validation functions for common input types and data structures
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validate email format
 */
export function validateEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

/**
 * Validate phone number (basic validation)
 */
export function validatePhone(phone: string): boolean {
  if (!phone || typeof phone !== 'string') return false;
  // Remove common formatting characters
  const cleaned = phone.replace(/[\s\-\(\)\.]/g, '');
  // Check if it's 10-15 digits
  return /^\d{10,15}$/.test(cleaned);
}

/**
 * Validate URL format
 */
export function validateUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate postal code (US format)
 */
export function validatePostalCode(postalCode: string): boolean {
  if (!postalCode || typeof postalCode !== 'string') return false;
  // US ZIP code: 5 digits or 5+4 format
  return /^\d{5}(-\d{4})?$/.test(postalCode.trim());
}

/**
 * Validate state code (US 2-letter state codes)
 */
export function validateStateCode(state: string): boolean {
  if (!state || typeof state !== 'string') return false;
  const usStates = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'
  ];
  return usStates.includes(state.trim().toUpperCase());
}

/**
 * Sanitize string input (trim and remove dangerous characters)
 */
export function sanitizeString(input: string, maxLength?: number): string {
  if (!input || typeof input !== 'string') return '';
  let sanitized = input.trim();
  
  // Remove null bytes and control characters (except newlines and tabs)
  sanitized = sanitized.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '');
  
  // Apply length limit if specified
  if (maxLength && sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized;
}

/**
 * Validate required fields
 */
export function validateRequired(
  data: Record<string, any>,
  fields: string[]
): ValidationResult {
  const errors: string[] = [];
  
  for (const field of fields) {
    const value = data[field];
    if (value === undefined || value === null || value === '') {
      errors.push(`${field} is required`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate string length
 */
export function validateLength(
  value: string,
  min?: number,
  max?: number,
  fieldName = 'Field'
): ValidationResult {
  const errors: string[] = [];
  
  if (min !== undefined && value.length < min) {
    errors.push(`${fieldName} must be at least ${min} characters`);
  }
  
  if (max !== undefined && value.length > max) {
    errors.push(`${fieldName} must be no more than ${max} characters`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate ID format (CUID)
 */
export function validateId(id: string): boolean {
  if (!id || typeof id !== 'string') return false;
  // CUID format: starts with 'c' followed by 24 alphanumeric characters
  return /^c[a-z0-9]{24}$/.test(id);
}

/**
 * Validate pagination parameters
 */
export function validatePagination(query: any): {
  page: number;
  limit: number;
  errors: string[];
} {
  const errors: string[] = [];
  let page = 1;
  let limit = 50;
  
  if (query.page !== undefined) {
    const pageNum = parseInt(query.page, 10);
    if (isNaN(pageNum) || pageNum < 1) {
      errors.push('page must be a positive integer');
    } else {
      page = pageNum;
    }
  }
  
  if (query.limit !== undefined) {
    const limitNum = parseInt(query.limit, 10);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push('limit must be between 1 and 100');
    } else {
      limit = limitNum;
    }
  }
  
  return { page, limit, errors };
}

/**
 * Validate and sanitize address fields
 */
export function validateAddress(address: {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}): ValidationResult {
  const errors: string[] = [];
  
  if (!address.line1 || address.line1.trim().length === 0) {
    errors.push('Address line1 is required');
  }
  
  if (!address.city || address.city.trim().length === 0) {
    errors.push('City is required');
  }
  
  if (!address.state || address.state.trim().length === 0) {
    errors.push('State is required');
  } else if (!validateStateCode(address.state)) {
    errors.push('State must be a valid 2-letter US state code');
  }
  
  if (!address.postalCode || address.postalCode.trim().length === 0) {
    errors.push('Postal code is required');
  } else if (!validatePostalCode(address.postalCode)) {
    errors.push('Postal code must be a valid US ZIP code format');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate customer data
 */
export function validateCustomer(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  const requiredCheck = validateRequired(data, ['name']);
  errors.push(...requiredCheck.errors);
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.primaryEmail && !validateEmail(data.primaryEmail)) {
    errors.push('Primary email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.phone && !validatePhone(data.phone)) {
    errors.push('Phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate job data
 */
export function validateJob(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.customerId) {
    errors.push('customerId is required');
  } else if (!validateId(data.customerId)) {
    errors.push('customerId must be a valid ID');
  }
  
  // Validate job site address
  if (!data.jobSiteAddressLine1 || !data.city || !data.state || !data.postalCode) {
    errors.push('Job site address (line1, city, state, postalCode) is required');
  } else {
    const addressCheck = validateAddress({
      line1: data.jobSiteAddressLine1,
      line2: data.jobSiteAddressLine2,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      country: data.country || 'USA',
    });
    errors.push(...addressCheck.errors);
  }
  
  // Validate contact email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate contact phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  // Validate status if provided
  if (data.status) {
    const validStatuses = ['lead', 'estimating', 'scheduled', 'working', 'complete', 'invoiced', 'paid', 'cancelled'];
    if (!validStatuses.includes(data.status)) {
      errors.push(`Status must be one of: ${validStatuses.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate billing profile data
 */
export function validateBillingProfile(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.customerId) {
    errors.push('customerId is required');
  } else if (!validateId(data.customerId)) {
    errors.push('customerId must be a valid ID');
  }
  
  if (!data.billingName) {
    errors.push('billingName is required');
  }
  
  // Validate billing address
  const addressCheck = validateAddress({
    line1: data.billingAddressLine1,
    line2: data.billingAddressLine2,
    city: data.city,
    state: data.state,
    postalCode: data.postalCode,
    country: data.country || 'USA',
  });
  errors.push(...addressCheck.errors);
  
  // Validate billing email if provided
  if (data.billingEmail && !validateEmail(data.billingEmail)) {
    errors.push('Billing email must be a valid email address');
  }
  
  // Validate billing phone if provided
  if (data.billingPhone && !validatePhone(data.billingPhone)) {
    errors.push('Billing phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate part data
 */
export function validatePart(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Part name is required');
  }
  
  if (!data.category || typeof data.category !== 'string' || data.category.trim().length === 0) {
    errors.push('Part category is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Part name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate part number if provided
  if (data.partNumber && typeof data.partNumber === 'string') {
    if (data.partNumber.length > 100) {
      errors.push('Part number must be no more than 100 characters');
    }
  }
  
  // Validate default unit if provided
  if (data.defaultUnit && typeof data.defaultUnit === 'string') {
    const validUnits = ['each', 'ft', 'in', 'yd', 'lb', 'oz', 'gal', 'qt', 'pt', 'fl oz'];
    if (!validUnits.includes(data.defaultUnit.toLowerCase())) {
      errors.push(`Default unit must be one of: ${validUnits.join(', ')}`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate supplier data
 */
export function validateSupplier(data: any): ValidationResult {
  const errors: string[] = [];
  
  // Required fields
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length === 0) {
    errors.push('Supplier name is required');
  }
  
  // Validate name length
  if (data.name) {
    const nameCheck = validateLength(data.name, 1, 255, 'Supplier name');
    errors.push(...nameCheck.errors);
  }
  
  // Validate email if provided
  if (data.contactEmail && !validateEmail(data.contactEmail)) {
    errors.push('Contact email must be a valid email address');
  }
  
  // Validate phone if provided
  if (data.contactPhone && !validatePhone(data.contactPhone)) {
    errors.push('Contact phone must be a valid phone number');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}
