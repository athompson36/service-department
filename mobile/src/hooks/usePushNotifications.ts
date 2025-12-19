/**
 * Hook for Push Notifications
 * Sets up push notification listeners and registration
 */

import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as Notifications from 'expo-notifications';
import { pushNotificationService } from '../services/pushNotificationService';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function usePushNotifications() {
  const navigation = useNavigation<NavigationProp>();
  const appState = useRef(AppState.currentState);
  const notificationListener = useRef<Notifications.Subscription>();
  const responseListener = useRef<Notifications.Subscription>();

  useEffect(() => {
    const setupPushNotifications = async () => {
      // Configure notification channels (Android)
      await pushNotificationService.configureNotificationChannels();

      // Register for push notifications
      await pushNotificationService.registerForPushNotifications();

      // Set up notification received handler
      notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
        pushNotificationService.handleNotification(notification);
      });

      // Set up notification response handler (when user taps notification)
      responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
        pushNotificationService.handleNotificationResponse(response);
        
        const data = response.notification.request.content.data as any;
        
        // Navigate based on notification type
        if (data?.type && data?.id) {
          switch (data.type) {
            case 'job':
              navigation.navigate('JobDetail', { jobId: data.id });
              break;
            case 'quote':
              navigation.navigate('QuoteDetail', { quoteId: data.id });
              break;
            case 'invoice':
              navigation.navigate('InvoiceDetail', { invoiceId: data.id });
              break;
            case 'payment':
              navigation.navigate('PaymentHistory');
              break;
            case 'compliance':
              navigation.navigate('ComplianceItemDetail', { itemId: data.id });
              break;
            default:
              // Navigate to home or relevant screen
              navigation.navigate('Home');
          }
        }
      });
    };

    setupPushNotifications();

    // Set up app state listener to re-register when app comes to foreground
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      // Clean up listeners
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
      subscription.remove();
    };
  }, [navigation]);

  const handleAppStateChange = async (nextAppState: AppStateStatus) => {
    if (
      appState.current.match(/inactive|background/) &&
      nextAppState === 'active'
    ) {
      // App has come to the foreground, re-register push token
      await pushNotificationService.registerForPushNotifications();
    }
    appState.current = nextAppState;
  };
}

