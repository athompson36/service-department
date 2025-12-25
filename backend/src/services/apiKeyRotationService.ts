/**
 * API Key Rotation Service
 * 
 * Automatically rotates API keys that are about to expire or have expired.
 * This runs as a background job to ensure API keys are always valid.
 */

import prisma from '../lib/prisma';
import { generateApiKey, hashApiKey } from '../middleware/auth';
import { logger } from '../utils/logger';

const log = logger.withContext('APIKeyRotation');

const API_KEY_ROTATION_DAYS = 90;
const ROTATION_WARNING_DAYS = 7; // Rotate keys 7 days before expiration

/**
 * Rotate API keys that are expiring soon or have expired
 */
export async function rotateExpiringApiKeys(): Promise<{
  rotated: number;
  errors: number;
}> {
  let rotated = 0;
  let errors = 0;

  try {
    const now = new Date();
    const warningDate = new Date(now.getTime() + ROTATION_WARNING_DAYS * 24 * 60 * 60 * 1000);

    // Find API keys that are expiring soon or have expired
    const expiringKeys = await prisma.apiKey.findMany({
      where: {
        isActive: true,
        OR: [
          // Expired keys
          {
            expiresAt: {
              lte: now,
            },
          },
          // Keys expiring within warning period
          {
            expiresAt: {
              lte: warningDate,
              gt: now,
            },
          },
        ],
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    log.info(`Found ${expiringKeys.length} API keys to rotate`);

    for (const keyRecord of expiringKeys) {
      try {
        // Generate new API key
        const newApiKey = await generateApiKey();
        const hashedKey = await hashApiKey(newApiKey);

        // Update the existing API key record (don't create new one to maintain user.apiKeyId link)
        await prisma.apiKey.update({
          where: { id: keyRecord.id },
          data: {
            key: hashedKey,
            isActive: true,
            expiresAt: new Date(now.getTime() + API_KEY_ROTATION_DAYS * 24 * 60 * 60 * 1000),
            lastUsedAt: null, // Reset last used
          },
        });

        rotated++;
        log.info(`Rotated API key for user ${keyRecord.user?.email || keyRecord.userId || 'unknown'}`);
        
        // Note: The actual API key value is not stored, so users will need to log in again
        // to get a new token. The API key rotation happens transparently in the background.
      } catch (error: any) {
        errors++;
        log.error(`Failed to rotate API key ${keyRecord.id}:`, error.message);
      }
    }

    return { rotated, errors };
  } catch (error: any) {
    log.error('API key rotation job failed:', error.message);
    return { rotated, errors: errors + 1 };
  }
}

/**
 * Start background job for API key rotation
 * Runs daily to check for expiring keys
 */
export function startApiKeyRotationJob(): void {
  const ROTATION_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

  log.info('Starting API key rotation background job');

  // Run immediately on startup
  rotateExpiringApiKeys().catch((error) => {
    log.error('Initial API key rotation failed:', error);
  });

  // Then run daily
  setInterval(() => {
    rotateExpiringApiKeys().catch((error) => {
      log.error('Scheduled API key rotation failed:', error);
    });
  }, ROTATION_INTERVAL);
}


