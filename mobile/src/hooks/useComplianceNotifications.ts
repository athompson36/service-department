/**
 * Hook for managing compliance reminder notifications
 */

import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { notificationService } from '../services/notificationService';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function useComplianceNotifications() {
  const navigation = useNavigation<NavigationProp>();
  const appState = useRef(AppState.currentState);
  const notificationListener = useRef<Notifications.Subscription>();
  const responseListener = useRef<Notifications.Subscription>();

  useEffect(() => {
    // Set up notification handlers
    const setupNotifications = async () => {
      // Request permissions
      await notificationService.requestPermissions();

      // Schedule initial notifications
      await scheduleNotificationsIfNeeded();

      // Set up notification received handler
      notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
        console.log('Notification received:', notification);
      });

      // Set up notification response handler (when user taps notification)
      responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
        
        if (data?.complianceItemId) {
          // Navigate to compliance item detail
          navigation.navigate('ComplianceItemDetail', {
            itemId: data.complianceItemId as string,
          });
        } else {
          // Navigate to compliance items list
          navigation.navigate('ComplianceItems');
        }
      });
    };

    setupNotifications();

    // Set up app state listener to refresh notifications when app comes to foreground
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      // Clean up listeners
      if (notificationListener.current) {
        Notifications.removeNotificationSubscription(notificationListener.current);
      }
      if (responseListener.current) {
        Notifications.removeNotificationSubscription(responseListener.current);
      }
      subscription.remove();
    };
  }, [navigation]);

  const handleAppStateChange = async (nextAppState: AppStateStatus) => {
    if (
      appState.current.match(/inactive|background/) &&
      nextAppState === 'active'
    ) {
      // App has come to the foreground, refresh notifications
      await scheduleNotificationsIfNeeded();
    }
    appState.current = nextAppState;
  };

  const scheduleNotificationsIfNeeded = async () => {
    try {
      const shouldRefresh = await notificationService.shouldRefreshNotifications();
      if (shouldRefresh) {
        const count = await notificationService.scheduleComplianceReminders();
        console.log(`Scheduled ${count} compliance reminder notifications`);
      }
    } catch (error) {
      console.error('Error scheduling compliance notifications:', error);
    }
  };
}

