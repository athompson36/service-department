/**
 * Pull-to-Refresh Component
 * Consistent pull-to-refresh wrapper for React Native
 */

import React from 'react';
import { RefreshControl, ScrollView, View, StyleSheet } from 'react-native';

export interface PullToRefreshProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
  colors?: string[];
  tintColor?: string;
  title?: string;
  titleColor?: string;
}

export default function PullToRefresh({
  refreshing,
  onRefresh,
  children,
  colors,
  tintColor,
  title,
  titleColor,
}: PullToRefreshProps) {
  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={colors}
          tintColor={tintColor}
          title={title}
          titleColor={titleColor}
        />
      }
      style={styles.container}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

