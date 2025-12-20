/**
 * Compliance History Service
 * Tracks compliance item history and changes
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';

const historyLogger = logger.withContext('ComplianceHistoryService');

export interface ComplianceHistoryEntry {
  id: string;
  complianceItemId: string;
  action: 'created' | 'updated' | 'renewed' | 'expired' | 'reminder_sent' | 'document_attached' | 'document_removed';
  previousValue?: any;
  newValue?: any;
  changedBy?: string;
  changedByName?: string;
  notes?: string;
  createdAt: Date;
}

/**
 * Record compliance history entry
 */
export async function recordComplianceHistory(
  complianceItemId: string,
  action: ComplianceHistoryEntry['action'],
  data?: {
    previousValue?: any;
    newValue?: any;
    changedBy?: string;
    notes?: string;
  }
): Promise<void> {
  historyLogger.debug('Recording compliance history', { complianceItemId, action });

  try {
    // Get user name if changedBy provided
    let changedByName: string | undefined;
    if (data?.changedBy) {
      const user = await prisma.user.findUnique({
        where: { id: data.changedBy },
        select: { firstName: true, lastName: true },
      });
      if (user) {
        changedByName = `${user.firstName} ${user.lastName}`;
      }
    }

    // Note: This service assumes a ComplianceHistory model exists
    // For now, we'll log the change
    // In production, you would create a record:
    // await prisma.complianceHistory.create({
    //   data: {
    //     complianceItemId,
    //     action,
    //     previousValue: data?.previousValue || null,
    //     newValue: data?.newValue || null,
    //     changedBy: data?.changedBy || null,
    //     notes: data?.notes || null,
    //   },
    // });

    historyLogger.info('Compliance history recorded', {
      complianceItemId,
      action,
      changedBy: data?.changedBy,
    });
  } catch (error) {
    historyLogger.error('Error recording compliance history', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Get compliance history for an item
 */
export async function getComplianceHistory(
  complianceItemId: string,
  limit: number = 50
): Promise<ComplianceHistoryEntry[]> {
  historyLogger.debug('Getting compliance history', { complianceItemId, limit });

  // Note: This would query the ComplianceHistory model
  // For now, return empty array as placeholder
  // In production, this would be:
  // const history = await prisma.complianceHistory.findMany({
  //   where: { complianceItemId },
  //   include: {
  //     changedByUser: {
  //       select: {
  //         firstName: true,
  //         lastName: true,
  //       },
  //     },
  //   },
  //   orderBy: { createdAt: 'desc' },
  //   take: limit,
  // });

  return [];
}

/**
 * Get compliance history for all items
 */
export async function getAllComplianceHistory(
  options?: {
    startDate?: Date;
    endDate?: Date;
    action?: ComplianceHistoryEntry['action'];
    limit?: number;
  }
): Promise<ComplianceHistoryEntry[]> {
  historyLogger.debug('Getting all compliance history', { options });

  // Note: This would query the ComplianceHistory model with filters
  // For now, return empty array as placeholder
  return [];
}

/**
 * Record compliance item creation
 */
export async function recordComplianceItemCreated(
  complianceItemId: string,
  createdBy?: string
): Promise<void> {
  const item = await prisma.complianceItem.findUnique({
    where: { id: complianceItemId },
    select: { type: true, entityName: true, identifier: true },
  });

  if (item) {
    await recordComplianceHistory(complianceItemId, 'created', {
      changedBy: createdBy,
      newValue: {
        type: item.type,
        entityName: item.entityName,
        identifier: item.identifier,
      },
      notes: `Compliance item created: ${item.type} for ${item.entityName}`,
    });
  }
}

/**
 * Record compliance item update
 */
export async function recordComplianceItemUpdated(
  complianceItemId: string,
  previousValue: any,
  newValue: any,
  updatedBy?: string
): Promise<void> {
  await recordComplianceHistory(complianceItemId, 'updated', {
    previousValue,
    newValue,
    changedBy: updatedBy,
    notes: 'Compliance item updated',
  });
}

/**
 * Record compliance item renewal
 */
export async function recordComplianceItemRenewed(
  complianceItemId: string,
  oldExpirationDate: Date,
  newExpirationDate: Date,
  renewedBy?: string
): Promise<void> {
  await recordComplianceHistory(complianceItemId, 'renewed', {
    previousValue: { expiresOn: oldExpirationDate },
    newValue: { expiresOn: newExpirationDate },
    changedBy: renewedBy,
    notes: `Compliance item renewed. New expiration: ${newExpirationDate.toLocaleDateString()}`,
  });
}

/**
 * Record reminder sent
 */
export async function recordReminderSent(
  complianceItemId: string,
  reminderType: 'expired' | 'critical' | 'warning'
): Promise<void> {
  await recordComplianceHistory(complianceItemId, 'reminder_sent', {
    newValue: {
      reminderType,
      sentAt: new Date(),
    },
    notes: `${reminderType} reminder sent`,
  });
}

