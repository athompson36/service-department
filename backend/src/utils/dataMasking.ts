/**
 * Data Masking Utilities
 * Masks PII (Personally Identifiable Information) in logs and responses
 */

import { logger } from './logger';

const log = logger.withContext('DataMasking');

/**
 * Mask email address
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) {
    return email;
  }

  const [local, domain] = email.split('@');
  const maskedLocal = local.length > 2
    ? `${local[0]}${'*'.repeat(local.length - 2)}${local[local.length - 1]}`
    : '**';

  return `${maskedLocal}@${domain}`;
}

/**
 * Mask phone number
 */
export function maskPhone(phone: string): string {
  if (!phone) {
    return phone;
  }

  // Remove non-digits
  const digits = phone.replace(/\D/g, '');

  if (digits.length < 4) {
    return '***';
  }

  // Show last 4 digits, mask the rest
  const last4 = digits.slice(-4);
  const masked = '*'.repeat(digits.length - 4);

  return `${masked}${last4}`;
}

/**
 * Mask credit card number
 */
export function maskCreditCard(cardNumber: string): string {
  if (!cardNumber) {
    return cardNumber;
  }

  const digits = cardNumber.replace(/\D/g, '');

  if (digits.length < 4) {
    return '****';
  }

  // Show last 4 digits only
  const last4 = digits.slice(-4);
  return `****-****-****-${last4}`;
}

/**
 * Mask SSN
 */
export function maskSSN(ssn: string): string {
  if (!ssn) {
    return ssn;
  }

  const digits = ssn.replace(/\D/g, '');

  if (digits.length !== 9) {
    return '***-**-****';
  }

  return `***-**-${digits.slice(-4)}`;
}

/**
 * Mask address
 */
export function maskAddress(address: string): string {
  if (!address) {
    return address;
  }

  // Keep first line, mask street number
  const lines = address.split('\n');
  const firstLine = lines[0];

  // Mask street number (first digits)
  const masked = firstLine.replace(/^\d+/, '***');

  return masked;
}

/**
 * Mask object with PII fields
 */
export function maskPII<T extends Record<string, any>>(obj: T): T {
  const masked = { ...obj };

  // Common PII field names
  const piiFields = [
    'email',
    'phone',
    'mobile',
    'creditCard',
    'cardNumber',
    'ssn',
    'socialSecurityNumber',
    'address',
    'streetAddress',
    'billingAddress',
    'shippingAddress',
  ];

  for (const field of piiFields) {
    if ((masked as any)[field]) {
      if (field.includes('email')) {
        (masked as any)[field] = maskEmail((masked as any)[field]);
      } else if (field.includes('phone') || field.includes('mobile')) {
        (masked as any)[field] = maskPhone((masked as any)[field]);
      } else if (field.includes('card') || field.includes('credit')) {
        (masked as any)[field] = maskCreditCard((masked as any)[field]);
      } else if (field.includes('ssn') || field.includes('social')) {
        (masked as any)[field] = maskSSN((masked as any)[field]);
      } else if (field.includes('address')) {
        (masked as any)[field] = maskAddress((masked as any)[field]);
      }
    }
  }

  return masked;
}

/**
 * Safe logger that masks PII
 */
export const safeLogger = {
  info: (message: string, data?: any) => {
    const maskedData = data ? maskPII(data) : undefined;
    log.info(message, maskedData);
  },
  error: (message: string, data?: any) => {
    const maskedData = data ? maskPII(data) : undefined;
    log.error(message, maskedData);
  },
  warn: (message: string, data?: any) => {
    const maskedData = data ? maskPII(data) : undefined;
    log.warn(message, maskedData);
  },
  debug: (message: string, data?: any) => {
    const maskedData = data ? maskPII(data) : undefined;
    log.debug(message, maskedData);
  },
};

