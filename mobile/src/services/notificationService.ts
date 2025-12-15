/**
 * Notification Service
 * Handles local notifications for compliance reminders
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { complianceService, ComplianceReminder } from './complianceService';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const NOTIFICATION_STORAGE_KEY = '@compliance:notification_ids';
const LAST_CHECK_KEY = '@compliance:last_check';

export interface ScheduledNotification {
  id: string;
  complianceItemId: string;
  scheduledDate: string;
  reminderDays: number;
}

export const notificationService = {
  /**
   * Request notification permissions
   */
  async requestPermissions(): Promise<boolean> {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('Notification permissions not granted');
        return false;
      }

      // Configure notification channel for Android
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('compliance-reminders', {
          name: 'Compliance Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF3B30',
        });
      }

      return true;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  },

  /**
   * Cancel all scheduled compliance notifications
   */
  async cancelAllNotifications(): Promise<void> {
    try {
      const storedIds = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
      if (storedIds) {
        const notificationIds: string[] = JSON.parse(storedIds);
        await Notifications.cancelAllScheduledNotificationsAsync();
        await AsyncStorage.removeItem(NOTIFICATION_STORAGE_KEY);
      }
    } catch (error) {
      console.error('Error canceling notifications:', error);
    }
  },

  /**
   * Get stored notification IDs
   */
  async getStoredNotificationIds(): Promise<string[]> {
    try {
      const stored = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error getting stored notification IDs:', error);
      return [];
    }
  },

  /**
   * Store notification IDs
   */
  async storeNotificationIds(ids: string[]): Promise<void> {
    try {
      await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(ids));
    } catch (error) {
      console.error('Error storing notification IDs:', error);
    }
  },

  /**
   * Schedule a notification for a compliance reminder
   */
  async scheduleNotification(
    complianceItem: ComplianceReminder['item'],
    reminderDays: number,
    scheduledDate: Date
  ): Promise<string | null> {
    try {
      const expiresOn = new Date(complianceItem.expiresOn);
      const daysUntilExpiry = Math.ceil((expiresOn.getTime() - scheduledDate.getTime()) / (1000 * 60 * 60 * 24));

      let title = 'Compliance Reminder';
      let body = `${complianceItem.entityName} - ${complianceItem.type} expires in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}`;

      if (daysUntilExpiry <= 0) {
        title = '⚠️ Compliance Expired';
        body = `${complianceItem.entityName} - ${complianceItem.type} has expired`;
      } else if (daysUntilExpiry <= 7) {
        title = '🔴 Urgent: Compliance Expiring Soon';
      } else if (daysUntilExpiry <= 30) {
        title = '🟠 Compliance Expiring Soon';
      }

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: {
            complianceItemId: complianceItem.id,
            reminderDays,
            expiresOn: complianceItem.expiresOn,
          },
          sound: true,
          priority: daysUntilExpiry <= 7 ? Notifications.AndroidNotificationPriority.HIGH : Notifications.AndroidNotificationPriority.DEFAULT,
        },
        trigger: scheduledDate,
      });

      return notificationId;
    } catch (error) {
      console.error('Error scheduling notification:', error);
      return null;
    }
  },

  /**
   * Schedule notifications for all upcoming compliance items
   */
  async scheduleComplianceReminders(): Promise<number> {
    let scheduledIds: string[] = [];
    
    try {
      // Request permissions first
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) {
        console.warn('Notification permissions not granted, skipping scheduling');
        return 0;
      }

      // Cancel existing notifications
      await this.cancelAllNotifications();

      // Get upcoming compliance items
      const response = await complianceService.getUpcomingComplianceItems({
        daysAhead: 90,
      });

      // Validate response
      if (!response || !response.data || !Array.isArray(response.data)) {
        console.warn('Invalid response from complianceService.getUpcomingComplianceItems');
        return 0;
      }

      scheduledIds = [];
      const now = new Date();

      for (const reminder of response.data) {
        try {
          const item = reminder?.item;
          if (!item || !item.expiresOn) {
            console.warn('Invalid compliance item, skipping:', reminder);
            continue;
          }

          const expiresOn = new Date(item.expiresOn);
          
          // Skip if already expired
          if (expiresOn < now || isNaN(expiresOn.getTime())) {
            continue;
          }

          // Parse reminder days configuration
          let reminderDays: number[] = [90, 60, 30];
          if (item.reminderDaysBefore) {
            try {
              const config = item.reminderDaysBefore as any;
              if (Array.isArray(config)) {
                reminderDays = config;
              } else if (config.daysBefore && Array.isArray(config.daysBefore)) {
                reminderDays = config.daysBefore;
              }
            } catch (error) {
              // Use default
            }
          }

          // Schedule notifications for each reminder day
          for (const daysBefore of reminderDays) {
            const reminderDate = new Date(expiresOn);
            reminderDate.setDate(reminderDate.getDate() - daysBefore);
            reminderDate.setHours(9, 0, 0, 0); // 9 AM

            // Only schedule if the reminder date is in the future
            if (reminderDate > now) {
              const notificationId = await this.scheduleNotification(
                item,
                daysBefore,
                reminderDate
              );

              if (notificationId) {
                scheduledIds.push(notificationId);
              }
            }
          }

          // Also schedule a notification for the day of expiration
          const expirationDate = new Date(expiresOn);
          expirationDate.setHours(9, 0, 0, 0);
          if (expirationDate > now) {
            const notificationId = await this.scheduleNotification(
              item,
              0,
              expirationDate
            );

            if (notificationId) {
              scheduledIds.push(notificationId);
            }
          }
        } catch (itemError) {
          console.warn('Error processing compliance item:', itemError);
          // Continue with next item
        }
      }

      // Store notification IDs
      if (scheduledIds.length > 0) {
        await this.storeNotificationIds(scheduledIds);
      }

      // Store last check time
      await AsyncStorage.setItem(LAST_CHECK_KEY, new Date().toISOString());

      return scheduledIds.length;
    } catch (error) {
      console.error('Error scheduling compliance reminders:', error);
      // Ensure scheduledIds is always an array before returning
      return Array.isArray(scheduledIds) ? scheduledIds.length : 0;
    }
  },

  /**
   * Get last check time
   */
  async getLastCheckTime(): Promise<Date | null> {
    try {
      const stored = await AsyncStorage.getItem(LAST_CHECK_KEY);
      return stored ? new Date(stored) : null;
    } catch (error) {
      return null;
    }
  },

  /**
   * Check if we should refresh notifications (e.g., daily)
   */
  async shouldRefreshNotifications(): Promise<boolean> {
    const lastCheck = await this.getLastCheckTime();
    if (!lastCheck) {
      return true;
    }

    const now = new Date();
    const hoursSinceLastCheck = (now.getTime() - lastCheck.getTime()) / (1000 * 60 * 60);
    
    // Refresh if more than 24 hours have passed
    return hoursSinceLastCheck >= 24;
  },

  /**
   * Get all scheduled notifications
   */
  async getAllScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
    return await Notifications.getAllScheduledNotificationsAsync();
  },
};

