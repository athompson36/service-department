/**
 * Compliance Service
 * 
 * Handles compliance item tracking and reminder calculations
 */

import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';

export interface ReminderConfig {
  daysBefore: number[];
  defaultDays?: number[];
}

export interface ComplianceReminder {
  item: any;
  daysUntilExpiry: number;
  reminderLevel: 'critical' | 'warning' | 'info';
  nextReminderDate: Date | null;
}

export const DEFAULT_REMINDER_DAYS = [90, 60, 30];

/**
 * Calculate reminders for compliance items
 */
export async function calculateReminders(
  reminderDays: number[] = DEFAULT_REMINDER_DAYS
): Promise<ComplianceReminder[]> {
  const now = new Date();
  const reminders: ComplianceReminder[] = [];

  // Get all compliance items
  const items = await prisma.complianceItem.findMany({
    orderBy: {
      expiresOn: 'asc',
    },
  });

  for (const item of items) {
    const expiresOn = new Date(item.expiresOn);
    const daysUntilExpiry = Math.ceil((expiresOn.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    // Skip if already expired
    if (daysUntilExpiry < 0) {
      reminders.push({
        item,
        daysUntilExpiry,
        reminderLevel: 'critical',
        nextReminderDate: null,
      });
      continue;
    }

    // Determine reminder level based on days until expiry
    let reminderLevel: 'critical' | 'warning' | 'info' = 'info';
    if (daysUntilExpiry <= 30) {
      reminderLevel = 'critical';
    } else if (daysUntilExpiry <= 60) {
      reminderLevel = 'warning';
    }

    // Get configured reminder days for this item
    let itemReminderDays = reminderDays;
    if (item.reminderDaysBefore) {
      try {
        const config = item.reminderDaysBefore as any;
        if (Array.isArray(config)) {
          itemReminderDays = config;
        } else if (config.daysBefore && Array.isArray(config.daysBefore)) {
          itemReminderDays = config.daysBefore;
        }
      } catch (error) {
        // Use default if parsing fails
        console.warn('Failed to parse reminderDaysBefore for item:', item.id);
      }
    }

    // Sort reminder days in descending order
    const sortedReminderDays = [...itemReminderDays].sort((a, b) => b - a);

    // Find the next reminder date
    let nextReminderDate: Date | null = null;
    for (const days of sortedReminderDays) {
      const reminderDate = new Date(expiresOn);
      reminderDate.setDate(reminderDate.getDate() - days);
      
      if (reminderDate <= now && daysUntilExpiry >= days) {
        nextReminderDate = reminderDate;
        break;
      }
    }

    // If no reminder date found but item is expiring soon, set to today
    if (!nextReminderDate && daysUntilExpiry <= Math.max(...sortedReminderDays)) {
      nextReminderDate = now;
    }

    reminders.push({
      item,
      daysUntilExpiry,
      reminderLevel,
      nextReminderDate,
    });
  }

  return reminders;
}

/**
 * Get upcoming compliance items that need attention
 */
export async function getUpcomingComplianceItems(
  daysAhead: number = 90
): Promise<ComplianceReminder[]> {
  const reminders = await calculateReminders();
  
  // Filter to items expiring within the specified days
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() + daysAhead);

  return reminders.filter(reminder => {
    const expiresOn = new Date(reminder.item.expiresOn);
    return expiresOn <= cutoffDate;
  });
}

/**
 * Get compliance items by type
 */
export async function getComplianceItemsByType(type: string): Promise<any[]> {
  return prisma.complianceItem.findMany({
    where: {
      type,
    },
    orderBy: {
      expiresOn: 'asc',
    },
  });
}

/**
 * Add attachment to compliance item
 */
export async function addAttachmentToComplianceItem(
  itemId: string,
  attachment: {
    url: string;
    filename: string;
    mimeType?: string;
    uploadedAt?: Date;
  }
): Promise<any> {
  const item = await prisma.complianceItem.findUnique({
    where: { id: itemId },
  });

  if (!item) {
    throw new Error('Compliance item not found');
  }

  // Get existing attachments
  let attachments: any[] = [];
  if (item.attachmentsJson) {
    try {
      attachments = Array.isArray(item.attachmentsJson)
        ? item.attachmentsJson
        : JSON.parse(item.attachmentsJson as string);
    } catch (error) {
      attachments = [];
    }
  }

  // Add new attachment
  attachments.push({
    ...attachment,
    uploadedAt: attachment.uploadedAt || new Date(),
    id: `att_${Date.now()}`,
  });

  // Update item
  return prisma.complianceItem.update({
    where: { id: itemId },
    data: {
      attachmentsJson: attachments as Prisma.InputJsonValue,
    },
  });
}

/**
 * Remove attachment from compliance item
 */
export async function removeAttachmentFromComplianceItem(
  itemId: string,
  attachmentId: string
): Promise<any> {
  const item = await prisma.complianceItem.findUnique({
    where: { id: itemId },
  });

  if (!item) {
    throw new Error('Compliance item not found');
  }

  // Get existing attachments
  let attachments: any[] = [];
  if (item.attachmentsJson) {
    try {
      attachments = Array.isArray(item.attachmentsJson)
        ? item.attachmentsJson
        : JSON.parse(item.attachmentsJson as string);
    } catch (error) {
      attachments = [];
    }
  }

  // Remove attachment
  attachments = attachments.filter((att: any) => att.id !== attachmentId);

  // Update item
  return prisma.complianceItem.update({
    where: { id: itemId },
    data: {
      attachmentsJson: attachments.length > 0 ? (attachments as Prisma.InputJsonValue) : Prisma.JsonNull,
    },
  });
}










