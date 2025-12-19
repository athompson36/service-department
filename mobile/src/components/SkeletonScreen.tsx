/**
 * Skeleton Screen Component
 * Loading placeholder with shimmer effect
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

export interface SkeletonScreenProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
  children?: React.ReactNode;
}

export default function SkeletonScreen({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
  children,
}: SkeletonScreenProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const shimmer = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    shimmer.start();

    return () => shimmer.stop();
  }, [shimmerAnim]);

  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  if (children) {
    return (
      <View style={[styles.container, style]}>
        {children}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: '#E1E9EE',
              opacity,
            },
          ]}
        />
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: '#E1E9EE',
          opacity,
        },
        style,
      ]}
    />
  );
}

/**
 * Skeleton List Item
 */
export function SkeletonListItem() {
  return (
    <View style={styles.listItem}>
      <SkeletonScreen width={50} height={50} borderRadius={25} />
      <View style={styles.listItemContent}>
        <SkeletonScreen width="70%" height={16} style={styles.marginBottom} />
        <SkeletonScreen width="50%" height={14} />
      </View>
    </View>
  );
}

/**
 * Skeleton Card
 */
export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <SkeletonScreen width="100%" height={200} borderRadius={8} style={styles.marginBottom} />
      <SkeletonScreen width="80%" height={18} style={styles.marginBottom} />
      <SkeletonScreen width="60%" height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  listItem: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'center',
  },
  listItemContent: {
    flex: 1,
    marginLeft: 12,
  },
  card: {
    padding: 16,
    margin: 8,
    backgroundColor: '#fff',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  marginBottom: {
    marginBottom: 8,
  },
});

