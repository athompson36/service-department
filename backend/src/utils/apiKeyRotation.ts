/**
 * API Key Rotation Utility
 * Manages API key rotation for security
 */

import prisma from '../lib/prisma';
import { logger } from './logger';
import { logAuditEvent, AuditActions, AuditResources } from './auditLogger';
import crypto from 'crypto';

const log = logger.withContext('APIKeyRotation');

export interface RotationConfig {
  maxAge?: number; // Maximum age in days before rotation required
  warningDays?: number; // Days before expiration to warn
  autoRotate?: boolean; // Automatically rotate expired keys
  notifyOnRotation?: boolean; // Send notification when key is rotated
}

/**
 * Generate new API key
 */
export function generateApiKey(): string {
  return `sk_${crypto.randomBytes(32).toString('hex')}`;
}

/**
 * Check if API key needs rotation
 */
export async function checkKeyRotation(
  keyId: string,
  config: RotationConfig = {}
): Promise<{
  needsRotation: boolean;
  daysUntilExpiration?: number;
  warning?: string;
}> {
  const { maxAge = 90, warningDays = 7 } = config;

  try {
    const apiKey = await prisma.apiKey.findUnique({
      where: { id: keyId },
    });

    if (!apiKey) {
      return { needsRotation: false };
    }

    const createdAt = new Date(apiKey.createdAt);
    const ageInDays = Math.floor(
      (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24)
    );

    const daysUntilExpiration = maxAge - ageInDays;

    if (ageInDays >= maxAge) {
      return {
        needsRotation: true,
        daysUntilExpiration: 0,
        warning: 'API key has expired and must be rotated',
      };
    }

    if (daysUntilExpiration <= warningDays) {
      return {
        needsRotation: false,
        daysUntilExpiration,
        warning: `API key will expire in ${daysUntilExpiration} days`,
      };
    }

    return {
      needsRotation: false,
      daysUntilExpiration,
    };
  } catch (error: any) {
    log.error('Failed to check key rotation', error instanceof Error ? error : new Error(String(error)));
    return { needsRotation: false };
  }
}

/**
 * Rotate API key
 */
export async function rotateApiKey(
  keyId: string,
  userId: string,
  config: RotationConfig = {}
): Promise<{
  success: boolean;
  newKey?: string;
  error?: string;
}> {
  const { autoRotate = false, notifyOnRotation = true } = config;

  try {
    const apiKey = await prisma.apiKey.findUnique({
      where: { id: keyId },
      include: { user: true },
    });

    if (!apiKey) {
      return {
        success: false,
        error: 'API key not found',
      };
    }

    // Check if rotation is needed
    const rotationCheck = await checkKeyRotation(keyId, config);
    if (!rotationCheck.needsRotation && !autoRotate) {
      return {
        success: false,
        error: 'API key does not need rotation yet',
      };
    }

    // Generate new key
    const newKeyValue = generateApiKey();

    // Create new key record
    const newKey = await prisma.apiKey.create({
      data: {
        key: newKeyValue,
        name: `${apiKey.name} (rotated)`,
        userId: apiKey.userId,
        expiresAt: apiKey.expiresAt,
        permissions: apiKey.permissions,
        isActive: true,
      },
    });

    // Deactivate old key (don't delete for audit trail)
    await prisma.apiKey.update({
      where: { id: keyId },
      data: {
        isActive: false,
        // Note: rotatedAt and rotatedToId fields may not exist in schema
        // If they do, uncomment these lines:
        // rotatedAt: new Date(),
        // rotatedToId: newKey.id,
      },
    });

    // Log audit event
    await logAuditEvent({
      userId,
      userEmail: apiKey.user?.email,
      action: AuditActions.API_KEY_ROTATE,
      resource: AuditResources.API_KEY,
      resourceId: keyId,
      details: {
        oldKeyId: keyId,
        newKeyId: newKey.id,
      },
      success: true,
    });

    log.info('API key rotated', {
      oldKeyId: keyId,
      newKeyId: newKey.id,
      userId,
    });

    // TODO: Send notification if notifyOnRotation is true
    if (notifyOnRotation) {
      // Send email/notification to user
    }

    return {
      success: true,
      newKey: newKeyValue, // Return new key (user should save this)
    };
  } catch (error: any) {
    log.error('Failed to rotate API key', error instanceof Error ? error : new Error(String(error)));

    await logAuditEvent({
      userId,
      action: AuditActions.API_KEY_ROTATE,
      resource: AuditResources.API_KEY,
      resourceId: keyId,
      success: false,
      error: error.message,
    });

    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Get keys that need rotation
 */
export async function getKeysNeedingRotation(
  config: RotationConfig = {}
): Promise<Array<{
  id: string;
  name: string;
  userId: string;
  userEmail?: string;
  createdAt: Date;
  daysUntilExpiration: number;
  warning?: string;
}>> {
  const { maxAge = 90, warningDays = 7 } = config;

  try {
    const keys = await prisma.apiKey.findMany({
      where: {
        isActive: true,
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    const keysNeedingRotation: Array<{
      id: string;
      name: string;
      userId: string;
      userEmail?: string;
      createdAt: Date;
      daysUntilExpiration: number;
      warning?: string;
    }> = [];

    for (const key of keys) {
      const rotationCheck = await checkKeyRotation(key.id, config);
      
      if (rotationCheck.needsRotation || rotationCheck.warning) {
        const createdAt = new Date(key.createdAt);
        const ageInDays = Math.floor(
          (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24)
        );
        const daysUntilExpiration = maxAge - ageInDays;

        keysNeedingRotation.push({
          id: key.id,
          name: key.name,
          userId: key.userId,
          userEmail: key.user?.email,
          createdAt,
          daysUntilExpiration,
          warning: rotationCheck.warning,
        });
      }
    }

    return keysNeedingRotation;
  } catch (error: any) {
    log.error('Failed to get keys needing rotation', error instanceof Error ? error : new Error(String(error)));
    return [];
  }
}

/**
 * Auto-rotate expired keys
 */
export async function autoRotateExpiredKeys(
  userId: string,
  config: RotationConfig = {}
): Promise<{
  rotated: number;
  errors: number;
}> {
  const keysNeedingRotation = await getKeysNeedingRotation({
    ...config,
    autoRotate: true,
  });

  let rotated = 0;
  let errors = 0;

  for (const key of keysNeedingRotation) {
    if (key.daysUntilExpiration <= 0) {
      const result = await rotateApiKey(key.id, userId, {
        ...config,
        autoRotate: true,
      });

      if (result.success) {
        rotated++;
      } else {
        errors++;
      }
    }
  }

  return { rotated, errors };
}

