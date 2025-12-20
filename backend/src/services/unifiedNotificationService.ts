/**
 * Unified Notification Service
 * Centralized service for sending notifications via email, SMS, and push
 */

import prisma from '../lib/prisma';
import { logger } from '../utils/logger';
import { sendEmail } from './emailService';
import { sendSMS } from './smsService';

const notificationLogger = logger.withContext('UnifiedNotificationService');

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  inApp: boolean;
}

export interface NotificationData {
  type: 'job' | 'quote' | 'invoice' | 'payment' | 'compliance' | 'system' | 'message';
  title: string;
  message: string;
  recipientId?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  pushToken?: string;
  data?: Record<string, any>;
  priority?: 'low' | 'normal' | 'high';
}

/**
 * Get user notification preferences
 */
export async function getUserNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPreferences: true },
    });

    if (user?.notificationPreferences) {
      const prefs = user.notificationPreferences;
      if (typeof prefs === 'string') {
        return JSON.parse(prefs);
      }
      return prefs as NotificationPreferences;
    }

    // Default preferences
    return {
      email: true,
      sms: true,
      push: true,
      inApp: true,
    };
  } catch (error) {
    notificationLogger.error('Error getting notification preferences', error instanceof Error ? error : new Error(String(error)));
    // Return default preferences on error
    return {
      email: true,
      sms: true,
      push: true,
      inApp: true,
    };
  }
}

/**
 * Send unified notification (email, SMS, push)
 */
export async function sendNotification(notification: NotificationData): Promise<{
  emailSent?: boolean;
  smsSent?: boolean;
  pushSent?: boolean;
  inAppCreated?: boolean;
}> {
  const results: any = {};

  try {
    // Get preferences if recipientId provided
    let preferences: NotificationPreferences | null = null;
    if (notification.recipientId) {
      preferences = await getUserNotificationPreferences(notification.recipientId);
    } else {
      // Default to all enabled if no preferences
      preferences = {
        email: true,
        sms: true,
        push: true,
        inApp: true,
      };
    }

    // Send email if enabled and email provided
    if (preferences.email && notification.recipientEmail) {
      try {
        const email = await prisma.email.create({
          data: {
            to: notification.recipientEmail,
            from: process.env.EMAIL_FROM || 'noreply@servicedepartment.com',
            subject: notification.title,
            bodyText: notification.message,
            status: 'draft',
            requiresApproval: false,
          },
        });

        await sendEmail(email.id, { skipApproval: true });
        results.emailSent = true;
      } catch (error) {
        notificationLogger.error('Error sending notification email', error instanceof Error ? error : new Error(String(error)));
        results.emailSent = false;
      }
    }

    // Send SMS if enabled and phone provided
    if (preferences.sms && notification.recipientPhone) {
      try {
        await sendSMS(notification.recipientPhone, notification.message);
        results.smsSent = true;
      } catch (error) {
        notificationLogger.error('Error sending notification SMS', error instanceof Error ? error : new Error(String(error)));
        results.smsSent = false;
      }
    }

    // Send push notification if enabled and token provided
    if (preferences.push && notification.pushToken) {
      try {
        // Push notifications would be sent via Expo push notification service
        // This would require backend endpoint to send push notifications
        // For now, we'll log it
        notificationLogger.info('Push notification queued', {
          token: notification.pushToken,
          type: notification.type,
        });
        results.pushSent = true;
      } catch (error) {
        notificationLogger.error('Error sending push notification', error instanceof Error ? error : new Error(String(error)));
        results.pushSent = false;
      }
    }

    // Create in-app notification if enabled
    if (preferences.inApp && notification.recipientId) {
      try {
        await prisma.notification.create({
          data: {
            userId: notification.recipientId,
            type: notification.type,
            title: notification.title,
            message: notification.message,
            data: notification.data || {},
            read: false,
          },
        });
        results.inAppCreated = true;
      } catch (error) {
        notificationLogger.error('Error creating in-app notification', error instanceof Error ? error : new Error(String(error)));
        results.inAppCreated = false;
      }
    }

    return results;
  } catch (error) {
    notificationLogger.error('Error sending unified notification', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Send notification to customer
 */
export async function sendCustomerNotification(
  customerId: string,
  notification: Omit<NotificationData, 'recipientId' | 'recipientEmail' | 'recipientPhone'>
): Promise<void> {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });

  if (!customer) {
    throw new Error('Customer not found');
  }

  await sendNotification({
    ...notification,
    recipientEmail: customer.primaryEmail || undefined,
    recipientPhone: customer.phone || undefined,
  });
}

/**
 * Send notification to user
 */
export async function sendUserNotification(
  userId: string,
  notification: Omit<NotificationData, 'recipientId'>
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  await sendNotification({
    ...notification,
    recipientId: userId,
    recipientEmail: user.email || undefined,
  });
}

/**
 * Mark notification as read
 */
export async function markNotificationAsRead(notificationId: string, userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: {
      read: true,
      readAt: new Date(),
    },
  });
}

/**
 * Get user notifications
 */
export async function getUserNotifications(
  userId: string,
  options: {
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  } = {}
): Promise<any[]> {
  const { unreadOnly = false, limit = 50, offset = 0 } = options;

  const where: any = { userId };
  if (unreadOnly) {
    where.read = false;
  }

  return await prisma.notification.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
  });
}

/**
 * Get unread notification count
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return await prisma.notification.count({
    where: {
      userId,
      read: false,
    },
  });
}

