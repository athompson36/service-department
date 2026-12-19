/**
 * Configuration Validator
 * Validates environment variables and configuration on startup
 */

import { logger } from './logger';
import { env } from '../config/env';

interface ValidationRule {
  name: string;
  required: boolean;
  validator?: (value: string) => boolean;
  message?: string;
  warning?: boolean; // If true, only warns instead of failing
}

const validationRules: ValidationRule[] = [
  // Required
  {
    name: 'DATABASE_URL',
    required: true,
    validator: (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
    message: 'DATABASE_URL must be a valid PostgreSQL connection string',
  },
  {
    name: 'JWT_SECRET',
    required: process.env.NODE_ENV === 'production',
    validator: (value) => value.length >= 32 && value !== 'change-me-in-production',
    message: 'JWT_SECRET must be at least 32 characters and not a default placeholder',
    warning: process.env.NODE_ENV !== 'production',
  },
  {
    name: 'ENCRYPTION_KEY',
    required: process.env.NODE_ENV === 'production',
    validator: (value) => value.length >= 32,
    message: 'ENCRYPTION_KEY must be at least 32 characters long',
    warning: process.env.NODE_ENV !== 'production',
  },
  {
    name: 'PORT',
    required: false,
    validator: (value) => {
      const port = parseInt(value, 10);
      return !isNaN(port) && port > 0 && port < 65536;
    },
    message: 'PORT must be a valid number between 1 and 65535',
  },
  {
    name: 'NODE_ENV',
    required: false,
    validator: (value) => ['development', 'production', 'test'].includes(value),
    message: 'NODE_ENV must be development, production, or test',
  },
  // Optional but validated if present
  {
    name: 'OPENAI_API_KEY',
    required: false,
    validator: (value) => value.startsWith('sk-'),
    message: 'OPENAI_API_KEY must start with "sk-"',
    warning: true,
  },
  {
    name: 'SENTRY_DSN',
    required: false,
    validator: (value) => value.startsWith('https://'),
    message: 'SENTRY_DSN must be a valid HTTPS URL',
    warning: true,
  },
  {
    name: 'REDIS_URL',
    required: false,
    validator: (value) => value.startsWith('redis://') || value.startsWith('rediss://'),
    message: 'REDIS_URL must be a valid Redis connection string',
    warning: true,
  },
  {
    name: 'EMAIL_FROM',
    required: false,
    validator: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    message: 'EMAIL_FROM must be a valid email address',
    warning: true,
  },
];

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate configuration
 */
export function validateConfig(): ValidationResult {
  const result: ValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
  };

  const configLogger = logger.withContext('ConfigValidator');

  for (const rule of validationRules) {
    const value = process.env[rule.name];
    const isSet = value !== undefined && value !== '';

    // Check if required
    if (rule.required && !isSet) {
      result.valid = false;
      result.errors.push(`Required environment variable ${rule.name} is not set`);
      continue;
    }

    // Skip validation if not set and not required
    if (!isSet) {
      continue;
    }

    // Run validator if provided
    if (rule.validator && !rule.validator(value)) {
      const message = rule.message || `${rule.name} validation failed`;
      if (rule.warning) {
        result.warnings.push(`${rule.name}: ${message}`);
      } else {
        result.valid = false;
        result.errors.push(`${rule.name}: ${message}`);
      }
    }
  }

  // Log results
  if (result.errors.length > 0) {
    configLogger.error('Configuration validation failed', new Error(`Validation errors: ${result.errors.join(', ')}`));
  }

  if (result.warnings.length > 0) {
    configLogger.warn('Configuration warnings', {
      warnings: result.warnings,
    });
  }

  if (result.valid && result.warnings.length === 0) {
    configLogger.info('Configuration validation passed');
  }

  return result;
}

/**
 * Validate configuration and exit if invalid
 */
export function validateConfigOrExit(): void {
  const result = validateConfig();

  if (!result.valid) {
    console.error('\n❌ Configuration validation failed:');
    result.errors.forEach((error) => {
      console.error(`  • ${error}`);
    });
    console.error('\nPlease fix the configuration errors and try again.\n');
    process.exit(1);
  }

  if (result.warnings.length > 0) {
    console.warn('\n⚠️  Configuration warnings:');
    result.warnings.forEach((warning) => {
      console.warn(`  • ${warning}`);
    });
    console.warn('');
  }
}

/**
 * Get configuration summary (safe, no secrets)
 */
export function getConfigSummary(): Record<string, any> {
  return {
    nodeEnv: env.nodeEnv,
    port: env.port,
    databaseUrl: env.databaseUrl ? '***configured***' : 'not set',
    openaiApiKey: env.openaiApiKey ? '***configured***' : 'not set',
    sentryDsn: process.env.SENTRY_DSN ? '***configured***' : 'not set',
    redisUrl: process.env.REDIS_URL ? '***configured***' : 'not set',
    features: {
      aiEnabled: !!env.openaiApiKey,
      emailEnabled: !!env.sendgridApiKey,
      smsEnabled: !!env.twilioAccountSid,
      quickbooksEnabled: !!process.env.QUICKBOOKS_CLIENT_ID,
      plaidEnabled: !!env.plaidClientId,
      redisEnabled: !!process.env.REDIS_URL,
    },
  };
}

