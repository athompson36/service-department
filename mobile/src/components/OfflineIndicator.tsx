/**
 * Offline Indicator Component
 * Displays a banner when the app is offline
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { offlineService, OfflineState } from '../services/offlineService';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(false);
  const [slideAnim] = useState(new Animated.Value(-100));

  useEffect(() => {
    // Initialize offline service
    offlineService.init();

    // Get initial state
    setIsOffline(offlineService.isOffline());

    // Listen for state changes
    const handleStateChange = (state: OfflineState) => {
      setIsOffline(state.isOffline);

      // Animate in/out
      Animated.timing(slideAnim, {
        toValue: state.isOffline ? 0 : -100,
        duration: 300,
        useNativeDriver: true,
      }).start();
    };

    offlineService.on('stateChanged', handleStateChange);

    return () => {
      offlineService.off('stateChanged', handleStateChange);
    };
  }, []);

  if (!isOffline) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.content}>
        <Text style={styles.icon}>📡</Text>
        <Text style={styles.text}>No Internet Connection</Text>
        <Text style={styles.subtext}>Working offline</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FF6B6B',
    zIndex: 9999,
    paddingTop: 40, // Account for status bar
    paddingBottom: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
    marginRight: 8,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginRight: 8,
  },
  subtext: {
    color: '#FFFFFF',
    fontSize: 12,
    opacity: 0.9,
  },
});

export default OfflineIndicator;

