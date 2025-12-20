/**
 * Database Validation Utilities
 * Provides utilities to validate data against database constraints
 * and check constraint compliance
 */

import prisma from '../lib/prisma';
import { logger } from './logger';

const log = logger.withContext('DatabaseValidation');

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Email format validation
 */
export function validateEmail(email: string | null | undefined): boolean {
  if (!email) return true; // Optional field
  const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/i;
  return emailRegex.test(email);
}

/**
 * Phone format validation (flexible)
 */
export function validatePhone(phone: string | null | undefined): boolean {
  if (!phone) return true; // Optional field
  // International format or US format
  const internationalRegex = /^\+?[1-9]\d{1,14}$/;
  const usFormatRegex = /^[\d\s\-\(\)]+$/;
  return internationalRegex.test(phone) || usFormatRegex.test(phone);
}

/**
 * Postal code validation (US ZIP or international)
 */
export function validatePostalCode(postalCode: string | null | undefined): boolean {
  if (!postalCode) return false; // Required field
  // US ZIP code format (5 digits or 5+4)
  const usZipRegex = /^\d{5}(-\d{4})?$/;
  // International format (alphanumeric with spaces/hyphens)
  const internationalRegex = /^[A-Z0-9\s-]+$/i;
  return usZipRegex.test(postalCode) || internationalRegex.test(postalCode);
}

/**
 * Job number format validation (e.g., "24-066")
 */
export function validateJobNumber(jobNumber: string | null | undefined): boolean {
  if (!jobNumber) return true; // Optional field
  const regex = /^\d{2}-\d{3}$/;
  return regex.test(jobNumber);
}

/**
 * Quote number format validation (e.g., "Q24-066")
 */
export function validateQuoteNumber(quoteNumber: string): boolean {
  const regex = /^Q\d{2}-\d{3}$/;
  return regex.test(quoteNumber);
}

/**
 * Invoice number format validation (e.g., "INV-24-066")
 */
export function validateInvoiceNumber(invoiceNumber: string): boolean {
  const regex = /^INV-\d{2}-\d{3}$/;
  return regex.test(invoiceNumber);
}

/**
 * Status validation
 */
export function validateStatus(
  status: string,
  validStatuses: string[]
): boolean {
  return validStatuses.includes(status);
}

/**
 * Non-negative number validation
 */
export function validateNonNegative(value: number | null | undefined): boolean {
  if (value === null || value === undefined) return true; // Optional field
  return value >= 0;
}

/**
 * Positive number validation
 */
export function validatePositive(value: number | null | undefined): boolean {
  if (value === null || value === undefined) return true; // Optional field
  return value > 0;
}

/**
 * Range validation
 */
export function validateRange(
  value: number | null | undefined,
  min: number,
  max: number
): boolean {
  if (value === null || value === undefined) return true; // Optional field
  return value >= min && value <= max;
}

/**
 * String length validation
 */
export function validateLength(
  value: string | null | undefined,
  min: number,
  max: number
): boolean {
  if (!value) return min === 0; // Allow empty if min is 0
  return value.length >= min && value.length <= max;
}

/**
 * Date range validation (end must be after start)
 */
export function validateDateRange(
  startDate: Date | null | undefined,
  endDate: Date | null | undefined
): boolean {
  if (!startDate || !endDate) return true; // Optional fields
  return endDate >= startDate;
}

/**
 * Future date validation
 */
export function validateFutureDate(
  date: Date | null | undefined,
  referenceDate: Date = new Date()
): boolean {
  if (!date) return true; // Optional field
  return date > referenceDate;
}

/**
 * Check database constraints for a table
 */
export async function checkTableConstraints(
  tableName: string
): Promise<{
  constraints: Array<{
    name: string;
    type: string;
    definition: string;
  }>;
  errors: string[];
}> {
  try {
    const result = await prisma.$queryRaw<Array<{
      constraint_name: string;
      constraint_type: string;
      check_clause: string | null;
    }>>`
      SELECT 
        conname AS constraint_name,
        contype::text AS constraint_type,
        pg_get_constraintdef(oid) AS check_clause
      FROM pg_constraint
      WHERE conrelid = ${tableName}::regclass
        AND contype = 'c'
      ORDER BY conname;
    `;

    return {
      constraints: result.map((row: any) => ({
        name: row.constraint_name,
        type: row.constraint_type,
        definition: row.check_clause || '',
      })),
      errors: [],
    };
  } catch (error) {
    log.error(`Error checking constraints for table ${tableName}`, error instanceof Error ? error : new Error(String(error)));
    return {
      constraints: [],
      errors: [error instanceof Error ? error.message : 'Unknown error'],
    };
  }
}

/**
 * Validate data against database constraints before insert/update
 */
export async function validateDataAgainstConstraints(
  tableName: string,
  data: Record<string, any>
): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    // Get constraints for the table
    const { constraints } = await checkTableConstraints(tableName);

    // For each constraint, validate the relevant fields
    for (const constraint of constraints) {
      const definition = constraint.definition.toLowerCase();

      // Email validation
      if (definition.includes('email') && definition.includes('format')) {
        const emailFields = Object.keys(data).filter((key) =>
          key.toLowerCase().includes('email')
        );
        for (const field of emailFields) {
          if (data[field] && !validateEmail(data[field])) {
            errors.push(`${field}: Invalid email format`);
          }
        }
      }

      // Phone validation
      if (definition.includes('phone') && definition.includes('format')) {
        const phoneFields = Object.keys(data).filter((key) =>
          key.toLowerCase().includes('phone')
        );
        for (const field of phoneFields) {
          if (data[field] && !validatePhone(data[field])) {
            errors.push(`${field}: Invalid phone format`);
          }
        }
      }

      // Postal code validation
      if (definition.includes('postal_code') && definition.includes('format')) {
        if (data.postalCode || data.postal_code) {
          const postalCode = data.postalCode || data.postal_code;
          if (!validatePostalCode(postalCode)) {
            errors.push('postalCode: Invalid postal code format');
          }
        }
      }

      // Non-negative validation
      if (definition.includes('>= 0') || definition.includes('non_negative')) {
        const numericFields = Object.keys(data).filter((key) => {
          const value = data[key];
          return typeof value === 'number' && definition.includes(key.toLowerCase());
        });
        for (const field of numericFields) {
          if (data[field] !== null && data[field] !== undefined && data[field] < 0) {
            errors.push(`${field}: Value must be non-negative`);
          }
        }
      }

      // Positive validation
      if (definition.includes('> 0') || definition.includes('positive')) {
        const numericFields = Object.keys(data).filter((key) => {
          const value = data[key];
          return typeof value === 'number' && definition.includes(key.toLowerCase());
        });
        for (const field of numericFields) {
          if (data[field] !== null && data[field] !== undefined && data[field] <= 0) {
            errors.push(`${field}: Value must be positive`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  } catch (error) {
    log.error(`Error validating data for table ${tableName}`, error instanceof Error ? error : new Error(String(error)));
    return {
      valid: false,
      errors: [error instanceof Error ? error.message : 'Unknown validation error'],
      warnings,
    };
  }
}

/**
 * Get all database constraints
 */
export async function getAllConstraints(): Promise<Record<string, any[]>> {
  try {
    const result = await prisma.$queryRaw<Array<{
      table_name: string;
      constraint_name: string;
      constraint_type: string;
      check_clause: string | null;
    }>>`
      SELECT 
        t.relname AS table_name,
        conname AS constraint_name,
        contype::text AS constraint_type,
        pg_get_constraintdef(c.oid) AS check_clause
      FROM pg_constraint c
      JOIN pg_class t ON c.conrelid = t.oid
      WHERE contype = 'c'
        AND t.relkind = 'r'
        AND t.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
      ORDER BY t.relname, conname;
    `;

    const constraintsByTable: Record<string, any[]> = {};
    for (const row of result) {
      if (!constraintsByTable[row.table_name]) {
        constraintsByTable[row.table_name] = [];
      }
      constraintsByTable[row.table_name].push({
        name: row.constraint_name,
        type: row.constraint_type,
        definition: row.check_clause || '',
      });
    }

    return constraintsByTable;
  } catch (error) {
    log.error('Error getting all constraints', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

export default {
  validateEmail,
  validatePhone,
  validatePostalCode,
  validateJobNumber,
  validateQuoteNumber,
  validateInvoiceNumber,
  validateStatus,
  validateNonNegative,
  validatePositive,
  validateRange,
  validateLength,
  validateDateRange,
  validateFutureDate,
  checkTableConstraints,
  validateDataAgainstConstraints,
  getAllConstraints,
};

