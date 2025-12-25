/**
 * Encryption Service
 * Provides encryption/decryption for sensitive data at rest
 * Uses AES-256-GCM for authenticated encryption
 */

import * as crypto from 'crypto';
import { logger } from '../utils/logger';

const log = logger.withContext('Encryption');

/**
 * Encryption configuration
 */
interface EncryptionConfig {
  algorithm: string;
  keyLength: number;
  ivLength: number;
  saltLength: number;
  tagLength: number;
  iterations: number; // For key derivation
}

const DEFAULT_CONFIG: EncryptionConfig = {
  algorithm: 'aes-256-gcm',
  keyLength: 32, // 256 bits
  ivLength: 16, // 128 bits
  saltLength: 32, // 256 bits
  tagLength: 16, // 128 bits
  iterations: 100000, // PBKDF2 iterations
};

/**
 * Encryption Service
 * Handles encryption and decryption of sensitive data
 */
export class EncryptionService {
  private encryptionKey: Buffer;
  private config: EncryptionConfig;

  constructor(encryptionKey?: string, config: EncryptionConfig = DEFAULT_CONFIG) {
    // Get encryption key from environment or use provided key
    const key = encryptionKey || process.env.ENCRYPTION_KEY;
    
    if (!key) {
      throw new Error('ENCRYPTION_KEY environment variable is required for encryption service');
    }

    // Validate key length (should be at least 32 bytes for AES-256)
    if (key.length < 32) {
      throw new Error('ENCRYPTION_KEY must be at least 32 characters long');
    }

    // Set config before using it in deriveKey
    this.config = config;
    
    // Derive encryption key from master key
    this.encryptionKey = this.deriveKey(key);

    log.info('Encryption service initialized', {
      algorithm: config.algorithm,
      keyLength: config.keyLength,
    });
  }

  /**
   * Derive encryption key from master key using PBKDF2
   */
  private deriveKey(masterKey: string, salt?: Buffer): Buffer {
    const saltBuffer = salt || crypto.randomBytes(this.config.saltLength);
    
    return crypto.pbkdf2Sync(
      masterKey,
      saltBuffer,
      this.config.iterations,
      this.config.keyLength,
      'sha256'
    );
  }

  /**
   * Encrypt sensitive data
   * Returns base64-encoded string: salt + iv + encryptedData + authTag
   */
  encrypt(plaintext: string): string {
    if (!plaintext) {
      return plaintext;
    }

    try {
      // Generate random salt and IV
      const salt = crypto.randomBytes(this.config.saltLength);
      const iv = crypto.randomBytes(this.config.ivLength);

      // Derive key from master key and salt
      const key = this.deriveKey(process.env.ENCRYPTION_KEY || '', salt);

      // Create cipher
      const cipher = crypto.createCipheriv(this.config.algorithm, key, iv);

      // Encrypt
      let encrypted = cipher.update(plaintext, 'utf8', 'base64');
      encrypted += cipher.final('base64');

      // Get authentication tag
      const authTag = (cipher as any).getAuthTag();

      // Combine: salt (32 bytes) + iv (16 bytes) + authTag (16 bytes) + encrypted data
      const combined = Buffer.concat([
        salt,
        iv,
        authTag,
        Buffer.from(encrypted, 'base64'),
      ]);

      return combined.toString('base64');
    } catch (error) {
      log.error('Encryption failed', error instanceof Error ? error : new Error(String(error)));
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt encrypted data
   * Expects base64-encoded string: salt + iv + encryptedData + authTag
   */
  decrypt(encryptedData: string): string {
    if (!encryptedData) {
      return encryptedData;
    }

    try {
      // Decode base64
      const combined = Buffer.from(encryptedData, 'base64');

      // Extract components
      const salt = combined.slice(0, this.config.saltLength);
      const iv = combined.slice(
        this.config.saltLength,
        this.config.saltLength + this.config.ivLength
      );
      const authTag = combined.slice(
        this.config.saltLength + this.config.ivLength,
        this.config.saltLength + this.config.ivLength + this.config.tagLength
      );
      const encrypted = combined.slice(
        this.config.saltLength + this.config.ivLength + this.config.tagLength
      );

      // Derive key from master key and salt
      const key = this.deriveKey(process.env.ENCRYPTION_KEY || '', salt);

      // Create decipher
      const decipher = crypto.createDecipheriv(this.config.algorithm, key, iv);
      (decipher as any).setAuthTag(authTag);

      // Decrypt
      let decrypted = decipher.update(encrypted, undefined, 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      log.error('Decryption failed', error instanceof Error ? error : new Error(String(error)));
      throw new Error('Failed to decrypt data. Data may be corrupted or key may be incorrect.');
    }
  }

  /**
   * Encrypt a field in an object
   */
  encryptField<T extends Record<string, any>>(
    obj: T,
    fieldName: keyof T
  ): T {
    if (!obj || !obj[fieldName]) {
      return obj;
    }

    const value = obj[fieldName];
    if (typeof value !== 'string') {
      return obj;
    }

    return {
      ...obj,
      [fieldName]: this.encrypt(value),
    };
  }

  /**
   * Decrypt a field in an object
   */
  decryptField<T extends Record<string, any>>(
    obj: T,
    fieldName: keyof T
  ): T {
    if (!obj || !obj[fieldName]) {
      return obj;
    }

    const value = obj[fieldName];
    if (typeof value !== 'string') {
      return obj;
    }

    try {
      return {
        ...obj,
        [fieldName]: this.decrypt(value),
      };
    } catch (error) {
      log.warn(`Failed to decrypt field ${String(fieldName)}`, error);
      // Return original value if decryption fails (might not be encrypted)
      return obj;
    }
  }

  /**
   * Check if a string appears to be encrypted
   * Encrypted strings are base64 and have a specific length
   */
  isEncrypted(value: string): boolean {
    if (!value || typeof value !== 'string') {
      return false;
    }

    try {
      // Decode base64
      const decoded = Buffer.from(value, 'base64');
      
      // Check minimum length (salt + iv + tag = 64 bytes minimum)
      const minLength = this.config.saltLength + 
                       this.config.ivLength + 
                       this.config.tagLength;
      
      return decoded.length >= minLength;
    } catch {
      return false;
    }
  }

  /**
   * Generate a secure encryption key
   * Use this to generate ENCRYPTION_KEY for production
   */
  static generateKey(): string {
    return crypto.randomBytes(32).toString('base64');
  }

  /**
   * Hash a value (one-way, for passwords, etc.)
   * Uses bcrypt-like approach but with SHA-256 and salt
   */
  static hash(value: string, salt?: string): string {
    const saltBuffer = salt ? Buffer.from(salt, 'base64') : crypto.randomBytes(32);
    const hash = crypto.pbkdf2Sync(value, saltBuffer, 100000, 64, 'sha256');
    
    // Return: salt (base64) + hash (base64)
    return `${saltBuffer.toString('base64')}:${hash.toString('base64')}`;
  }

  /**
   * Verify a hashed value
   */
  static verifyHash(value: string, hashedValue: string): boolean {
    try {
      const [saltBase64, hashBase64] = hashedValue.split(':');
      if (!saltBase64 || !hashBase64) {
        return false;
      }

      const salt = Buffer.from(saltBase64, 'base64');
      const hash = crypto.pbkdf2Sync(value, salt, 100000, 64, 'sha256');
      const expectedHash = Buffer.from(hashBase64, 'base64');

      return crypto.timingSafeEqual(hash, expectedHash);
    } catch {
      return false;
    }
  }
}

// Export singleton instance (requires ENCRYPTION_KEY env var)
let encryptionServiceInstance: EncryptionService | null = null;

export function getEncryptionService(): EncryptionService {
  if (!encryptionServiceInstance) {
    encryptionServiceInstance = new EncryptionService();
  }
  return encryptionServiceInstance;
}

// Export for direct use
export const encryptionService = getEncryptionService();
export default encryptionService;

