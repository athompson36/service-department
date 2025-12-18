/**
 * Liquid Glass Theme (Glassmorphism)
 * Modern translucent glass effect theme for the mobile app
 */

import { StyleSheet, Platform } from 'react-native';

export const glassTheme = {
  // Colors
  colors: {
    // Background gradients
    background: {
      primary: 'rgba(10, 10, 20, 0.95)',
      secondary: 'rgba(15, 15, 25, 0.9)',
      tertiary: 'rgba(20, 20, 30, 0.85)',
      gradient: ['rgba(10, 10, 20, 0.95)', 'rgba(20, 20, 35, 0.9)'],
    },
    
    // Glass surfaces
    glass: {
      light: 'rgba(255, 255, 255, 0.1)',
      medium: 'rgba(255, 255, 255, 0.15)',
      dark: 'rgba(255, 255, 255, 0.05)',
      border: 'rgba(255, 255, 255, 0.2)',
      borderLight: 'rgba(255, 255, 255, 0.1)',
    },
    
    // Accent colors with glass effect
    accent: {
      primary: 'rgba(0, 122, 255, 0.8)',
      primaryLight: 'rgba(0, 122, 255, 0.3)',
      secondary: 'rgba(52, 199, 89, 0.8)',
      secondaryLight: 'rgba(52, 199, 89, 0.3)',
      danger: 'rgba(255, 59, 48, 0.8)',
      dangerLight: 'rgba(255, 59, 48, 0.3)',
      warning: 'rgba(255, 149, 0, 0.8)',
      warningLight: 'rgba(255, 149, 0, 0.3)',
    },
    
    // Text colors
    text: {
      primary: 'rgba(255, 255, 255, 0.95)',
      secondary: 'rgba(255, 255, 255, 0.7)',
      tertiary: 'rgba(255, 255, 255, 0.5)',
      inverse: 'rgba(0, 0, 0, 0.9)',
    },
    
    // Shadows with glow
    shadow: {
      light: 'rgba(0, 0, 0, 0.1)',
      medium: 'rgba(0, 0, 0, 0.2)',
      dark: 'rgba(0, 0, 0, 0.4)',
      glow: 'rgba(0, 122, 255, 0.3)',
      glowSecondary: 'rgba(52, 199, 89, 0.3)',
    },
  },
  
  // Spacing
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  // Border radius
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    round: 9999,
  },
  
  // Typography
  typography: {
    h1: {
      fontSize: 32,
      fontWeight: '700' as const,
      lineHeight: 40,
      color: 'rgba(255, 255, 255, 0.95)',
    },
    h2: {
      fontSize: 24,
      fontWeight: '600' as const,
      lineHeight: 32,
      color: 'rgba(255, 255, 255, 0.95)',
    },
    h3: {
      fontSize: 20,
      fontWeight: '600' as const,
      lineHeight: 28,
      color: 'rgba(255, 255, 255, 0.95)',
    },
    body: {
      fontSize: 16,
      fontWeight: '400' as const,
      lineHeight: 24,
      color: 'rgba(255, 255, 255, 0.9)',
    },
    bodySmall: {
      fontSize: 14,
      fontWeight: '400' as const,
      lineHeight: 20,
      color: 'rgba(255, 255, 255, 0.7)',
    },
    caption: {
      fontSize: 12,
      fontWeight: '400' as const,
      lineHeight: 16,
      color: 'rgba(255, 255, 255, 0.5)',
    },
  },
  
  // Glass effect styles
  glass: {
    // Base glass card
    card: {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
      ...Platform.select({
        ios: {
          shadowColor: 'rgba(0, 0, 0, 0.2)',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 1,
          shadowRadius: 12,
        },
        android: {
          elevation: 8,
        },
      }),
    },
    
    // Elevated glass card
    cardElevated: {
      backgroundColor: 'rgba(255, 255, 255, 0.15)',
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.25)',
      ...Platform.select({
        ios: {
          shadowColor: 'rgba(0, 0, 0, 0.3)',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 1,
          shadowRadius: 20,
        },
        android: {
          elevation: 12,
        },
      }),
    },
    
    // Glass button
    button: {
      backgroundColor: 'rgba(0, 122, 255, 0.2)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(0, 122, 255, 0.4)',
      paddingVertical: 12,
      paddingHorizontal: 24,
      ...Platform.select({
        ios: {
          shadowColor: 'rgba(0, 122, 255, 0.3)',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 1,
          shadowRadius: 8,
        },
        android: {
          elevation: 4,
        },
      }),
    },
    
    // Glass input
    input: {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
      paddingVertical: 12,
      paddingHorizontal: 16,
      color: 'rgba(255, 255, 255, 0.9)',
      fontSize: 16,
    },
    
    // Glass header
    header: {
      backgroundColor: 'rgba(10, 10, 20, 0.8)',
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255, 255, 255, 0.1)',
      ...Platform.select({
        ios: {
          shadowColor: 'rgba(0, 0, 0, 0.2)',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 1,
          shadowRadius: 8,
        },
        android: {
          elevation: 4,
        },
      }),
    },
    
    // Glass modal
    modal: {
      backgroundColor: 'rgba(10, 10, 20, 0.95)',
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
      ...Platform.select({
        ios: {
          shadowColor: 'rgba(0, 0, 0, 0.4)',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 1,
          shadowRadius: 24,
        },
        android: {
          elevation: 16,
        },
      }),
    },
  },
  
  // Animation durations
  animation: {
    fast: 150,
    normal: 300,
    slow: 500,
  },
};

// Common glass stylesheet
export const glassStyles = StyleSheet.create({
  // Background
  background: {
    flex: 1,
    backgroundColor: glassTheme.colors.background.primary,
  },
  
  backgroundGradient: {
    flex: 1,
    backgroundColor: glassTheme.colors.background.primary,
  },
  
  // Glass cards
  glassCard: glassTheme.glass.card,
  glassCardElevated: glassTheme.glass.cardElevated,
  
  // Glass buttons
  glassButton: glassTheme.glass.button,
  glassButtonText: {
    color: glassTheme.colors.text.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  
  glassButtonPrimary: {
    ...glassTheme.glass.button,
    backgroundColor: 'rgba(0, 122, 255, 0.3)',
    borderColor: 'rgba(0, 122, 255, 0.5)',
  },
  
  glassButtonSecondary: {
    ...glassTheme.glass.button,
    backgroundColor: 'rgba(52, 199, 89, 0.2)',
    borderColor: 'rgba(52, 199, 89, 0.4)',
  },
  
  glassButtonDanger: {
    ...glassTheme.glass.button,
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderColor: 'rgba(255, 59, 48, 0.4)',
  },
  
  // Glass inputs
  glassInput: glassTheme.glass.input,
  glassInputFocused: {
    ...glassTheme.glass.input,
    borderColor: 'rgba(0, 122, 255, 0.5)',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  
  // Glass header
  glassHeader: glassTheme.glass.header,
  
  // Glass modal
  glassModal: glassTheme.glass.modal,
  
  // Text styles
  textPrimary: glassTheme.typography.body,
  textSecondary: glassTheme.typography.bodySmall,
  textTertiary: glassTheme.typography.caption,
  textHeading: glassTheme.typography.h2,
  textHeadingLarge: glassTheme.typography.h1,
  
  // Spacing
  container: {
    flex: 1,
    padding: glassTheme.spacing.md,
  },
  
  section: {
    marginBottom: glassTheme.spacing.lg,
  },
  
  // Divider
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: glassTheme.spacing.md,
  },
});

export default glassTheme;









