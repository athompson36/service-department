/**
 * Encrypted Field Utility
 * Prisma middleware and helpers for automatically encrypting/decrypting fields
 */

import { encryptionService } from '../services/encryptionService';
import { logger } from './logger';

const log = logger.withContext('EncryptedField');

/**
 * Fields that should be encrypted/decrypted automatically
 */
export const ENCRYPTED_FIELDS: Record<string, string[]> = {
  BankAccount: ['plaidAccessToken'],
  User: ['passwordHash'], // If storing passwords
  // Add more models and fields as needed
};

/**
 * Prisma middleware for automatic encryption/decryption
 * Note: Type definition for middleware function
 */
export function encryptedFieldMiddleware(): (params: any, next: any) => Promise<any> {
  return async (params: any, next: any) => {
    const model = params.model;
    if (!model || !ENCRYPTED_FIELDS[model]) {
      return next(params);
    }

    const fieldsToEncrypt = ENCRYPTED_FIELDS[model];

    // Encrypt on create/update
    if (params.action === 'create' || params.action === 'update' || params.action === 'upsert') {
      if (params.args.data) {
        fieldsToEncrypt.forEach(field => {
          if (params.args.data[field] && typeof params.args.data[field] === 'string') {
            // Only encrypt if not already encrypted
            if (!encryptionService.isEncrypted(params.args.data[field])) {
              try {
                params.args.data[field] = encryptionService.encrypt(params.args.data[field]);
                log.debug(`Encrypted field ${field} in ${model}`);
              } catch (error) {
                log.error(`Failed to encrypt field ${field} in ${model}`, error instanceof Error ? error : new Error(String(error)));
              }
            }
          }
        });
      }

      // Handle update with nested data
      if (params.args.data && typeof params.args.data === 'object') {
        Object.keys(params.args.data).forEach(key => {
          if (params.args.data[key] && typeof params.args.data[key] === 'object') {
            fieldsToEncrypt.forEach(field => {
              if (params.args.data[key][field] && typeof params.args.data[key][field] === 'string') {
                if (!encryptionService.isEncrypted(params.args.data[key][field])) {
                  try {
                    params.args.data[key][field] = encryptionService.encrypt(params.args.data[key][field]);
                  } catch (error) {
                    log.error(`Failed to encrypt nested field ${field} in ${model}`, error instanceof Error ? error : new Error(String(error)));
                  }
                }
              }
            });
          }
        });
      }
    }

    // Execute query
    const result = await next(params);

    // Decrypt on read
    if (result) {
      if (Array.isArray(result)) {
        return result.map(item => decryptFields(item, model, fieldsToEncrypt));
      } else if (typeof result === 'object') {
        return decryptFields(result, model, fieldsToEncrypt);
      }
    }

    return result;
  };
}

/**
 * Decrypt fields in a result object
 */
function decryptFields(item: any, model: string, fieldsToDecrypt: string[]): any {
  if (!item || typeof item !== 'object') {
    return item;
  }

  const decrypted = { ...item };

  fieldsToDecrypt.forEach(field => {
    if (decrypted[field] && typeof decrypted[field] === 'string') {
      try {
        if (encryptionService.isEncrypted(decrypted[field])) {
          decrypted[field] = encryptionService.decrypt(decrypted[field]);
          log.debug(`Decrypted field ${field} in ${model}`);
        }
      } catch (error) {
        log.warn(`Failed to decrypt field ${field} in ${model}`, error);
        // Keep encrypted value if decryption fails
      }
    }
  });

  return decrypted;
}

/**
 * Manual encryption helper
 */
export function encryptField(model: string, field: string, value: string): string {
  if (!value) {
    return value;
  }

  if (!ENCRYPTED_FIELDS[model]?.includes(field)) {
    log.warn(`Field ${field} in ${model} is not configured for encryption`);
    return value;
  }

  try {
    return encryptionService.encrypt(value);
  } catch (error) {
    log.error(`Failed to encrypt ${field} in ${model}`, error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Manual decryption helper
 */
export function decryptField(model: string, field: string, value: string): string {
  if (!value) {
    return value;
  }

  if (!ENCRYPTED_FIELDS[model]?.includes(field)) {
    return value;
  }

  try {
    if (encryptionService.isEncrypted(value)) {
      return encryptionService.decrypt(value);
    }
    return value; // Not encrypted, return as-is
  } catch (error) {
    log.warn(`Failed to decrypt ${field} in ${model}`, error);
    return value; // Return original value on error
  }
}

