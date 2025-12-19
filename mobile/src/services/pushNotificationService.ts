/**
 * Push Notification Service
 * Handles remote push notifications (FCM for Android, APNs for iOS)
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../config/api';

const PUSH_TOKEN_STORAGE_KEY = '@push:expo_token';
const PUSH_TOKEN_SYNCED_KEY = '@push:token_synced';

export interface PushNotificationData {
  type: 'job' | 'quote' | 'invoice' | 'payment' | 'compliance' | 'message' | 'system';
  id?: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  priority?: 'default' | 'high';
  sound?: boolean;
  badge?: number;
}

export const pushNotificationService = {
  /**
   * Register device for push notifications
   * @returns {Promise<string | null>} Expo push token or null
   */
  async registerForPushNotifications(): Promise<string | null> {
    try {
      // Note: In Expo, push notifications work on simulators in development
      // but require physical devices or EAS Build for production

      // Request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('Push notification permissions not granted');
        return null;
      }

      // Get Expo push token
      const token = await Notifications.getExpoPushTokenAsync({
        projectId: process.env.EXPO_PROJECT_ID || 'your-project-id', // Should be set in app.json
      });

      // Store token locally
      await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token.data);

      // Sync token with backend
      await this.syncTokenWithBackend(token.data);

      console.log('Push notification token:', token.data);
      return token.data;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return null;
    }
  },

  /**
   * Sync push token with backend
   * @param {string} token - Expo push token
   */
  async syncTokenWithBackend(token: string): Promise<void> {
    try {
      const lastSynced = await AsyncStorage.getItem(PUSH_TOKEN_SYNCED_KEY);
      const now = Date.now();

      // Only sync if not synced in last 24 hours or token changed
      if (lastSynced && (now - parseInt(lastSynced)) < 24 * 60 * 60 * 1000) {
        const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
        if (storedToken === token) {
          return; // Already synced recently with same token
        }
      }

      // Send token to backend
      await apiClient.post('/push/register', {
        token,
        platform: Platform.OS,
        deviceId: Platform.OS === 'ios' ? 'iOS Device' : 'Android Device',
      });

      await AsyncStorage.setItem(PUSH_TOKEN_SYNCED_KEY, now.toString());
      console.log('Push token synced with backend');
    } catch (error) {
      console.error('Error syncing push token with backend:', error);
      // Don't throw - token sync failure shouldn't block app
    }
  },

  /**
   * Get stored push token
   * @returns {Promise<string | null>}
   */
  async getStoredToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
    } catch (error) {
      console.error('Error getting stored push token:', error);
      return null;
    }
  },

  /**
   * Unregister device (remove token from backend)
   */
  async unregister(): Promise<void> {
    try {
      const token = await this.getStoredToken();
      if (token) {
        await apiClient.post('/push/unregister', { token });
        await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
        await AsyncStorage.removeItem(PUSH_TOKEN_SYNCED_KEY);
        console.log('Push notifications unregistered');
      }
    } catch (error) {
      console.error('Error unregistering push notifications:', error);
    }
  },

  /**
   * Handle incoming push notification
   * @param {Notifications.Notification} notification
   */
  handleNotification(notification: Notifications.Notification): void {
    console.log('Push notification received:', notification);
    
    // You can add custom handling here
    // For example, update app state, show in-app notification, etc.
  },

  /**
   * Handle notification tap
   * @param {Notifications.NotificationResponse} response
   */
  handleNotificationResponse(response: Notifications.NotificationResponse): void {
    const data = response.notification.request.content.data as PushNotificationData;
    console.log('Push notification tapped:', data);

    // Navigation logic should be handled in the component that sets up listeners
    // This service just provides the data structure
  },

  /**
   * Configure notification channels (Android)
   */
  async configureNotificationChannels(): Promise<void> {
    if (Platform.OS === 'android') {
      // Job notifications
      await Notifications.setNotificationChannelAsync('jobs', {
        name: 'Job Notifications',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#007AFF',
        sound: 'default',
      });

      // Quote notifications
      await Notifications.setNotificationChannelAsync('quotes', {
        name: 'Quote Notifications',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#34C759',
        sound: 'default',
      });

      // Invoice notifications
      await Notifications.setNotificationChannelAsync('invoices', {
        name: 'Invoice Notifications',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF9500',
        sound: 'default',
      });

      // Payment notifications
      await Notifications.setNotificationChannelAsync('payments', {
        name: 'Payment Notifications',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#34C759',
        sound: 'default',
      });

      // Compliance notifications
      await Notifications.setNotificationChannelAsync('compliance', {
        name: 'Compliance Notifications',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF3B30',
        sound: 'default',
      });

      // System notifications
      await Notifications.setNotificationChannelAsync('system', {
        name: 'System Notifications',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'default',
      });
    }
  },
};

