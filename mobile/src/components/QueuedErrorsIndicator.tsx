/**
 * Queued Errors Indicator Component
 * Displays a banner when there are queued errors waiting to be retried
 */

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { offlineErrorHandler, QueuedError } from '../services/offlineErrorHandler';
import { offlineService } from '../services/offlineService';

export function QueuedErrorsIndicator() {
  const [queuedErrors, setQueuedErrors] = useState<QueuedError[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const [slideAnim] = useState(new Animated.Value(-100));

  useEffect(() => {
    // Get initial count
    updateErrorCount();

    // Listen for error queue changes
    const handleErrorQueued = () => updateErrorCount();
    const handleErrorRetried = () => updateErrorCount();
    const handleErrorRemoved = () => updateErrorCount();
    const handleErrorsCleared = () => updateErrorCount();
    const handleStateChange = () => {
      // Process queue when back online
      if (offlineService.isOnline()) {
        offlineErrorHandler.processErrorQueue();
      }
      updateErrorCount();
    };

    offlineErrorHandler.on('errorQueued', handleErrorQueued);
    offlineErrorHandler.on('errorRetried', handleErrorRetried);
    offlineErrorHandler.on('errorRemoved', handleErrorRemoved);
    offlineErrorHandler.on('errorsCleared', handleErrorsCleared);
    offlineService.on('stateChanged', handleStateChange);

    // Update count periodically
    const interval = setInterval(updateErrorCount, 5000);

    return () => {
      offlineErrorHandler.off('errorQueued', handleErrorQueued);
      offlineErrorHandler.off('errorRetried', handleErrorRetried);
      offlineErrorHandler.off('errorRemoved', handleErrorRemoved);
      offlineErrorHandler.off('errorsCleared', handleErrorsCleared);
      offlineService.off('stateChanged', handleStateChange);
      clearInterval(interval);
    };
  }, []);

  const updateErrorCount = () => {
    const errors = offlineErrorHandler.getQueuedErrors();
    setQueuedErrors(errors);
    const shouldShow = errors.length > 0 && offlineService.isOnline();
    
    if (shouldShow !== isVisible) {
      setIsVisible(shouldShow);
      Animated.timing(slideAnim, {
        toValue: shouldShow ? 0 : -100,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleRetry = async () => {
    await offlineErrorHandler.processErrorQueue();
    updateErrorCount();
  };

  const handleDismiss = async () => {
    // Don't clear errors, just hide the indicator
    setIsVisible(false);
    Animated.timing(slideAnim, {
      toValue: -100,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  if (!isVisible || queuedErrors.length === 0) {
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
        <Text style={styles.icon}>⚠️</Text>
        <View style={styles.textContainer}>
          <Text style={styles.text}>
            {queuedErrors.length} {queuedErrors.length === 1 ? 'error' : 'errors'} queued
          </Text>
          <Text style={styles.subtext}>Tap to retry failed operations</Text>
        </View>
        <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dismissButton} onPress={handleDismiss}>
          <Text style={styles.dismissButtonText}>✕</Text>
        </TouchableOpacity>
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
    backgroundColor: '#FF9500',
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  icon: {
    fontSize: 20,
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  text: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  subtext: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.9,
    marginTop: 2,
  },
  retryButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginLeft: 8,
  },
  retryButtonText: {
    color: '#FF9500',
    fontSize: 12,
    fontWeight: '600',
  },
  dismissButton: {
    padding: 4,
    marginLeft: 4,
  },
  dismissButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});

