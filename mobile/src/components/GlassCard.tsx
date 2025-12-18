/**
 * Glass Card Component
 * Reusable glassmorphism card component
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { glassStyles, glassTheme } from '../theme/glassTheme';

interface GlassCardProps {
  children: React.ReactNode;
  elevated?: boolean;
  style?: ViewStyle;
  intensity?: number;
}

export default function GlassCard({ 
  children, 
  elevated = false, 
  style,
  intensity = 20 
}: GlassCardProps) {
  return (
    <View style={[elevated ? glassStyles.glassCardElevated : glassStyles.glassCard, style]}>
      <BlurView
        intensity={intensity}
        tint="dark"
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    zIndex: 1,
  },
});









