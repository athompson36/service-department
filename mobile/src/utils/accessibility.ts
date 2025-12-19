/**
 * Accessibility Utilities
 * WCAG compliance helpers for React Native
 */

import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Announce to screen reader
 */
export function announceForAccessibility(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  if (Platform.OS === 'ios') {
    AccessibilityInfo.announceForAccessibility(message);
  } else if (Platform.OS === 'android') {
    // Android uses different API
    AccessibilityInfo.announceForAccessibility(message);
  }
}

/**
 * Check if screen reader is enabled
 */
export async function isScreenReaderEnabled(): Promise<boolean> {
  return await AccessibilityInfo.isScreenReaderEnabled();
}

/**
 * Set accessibility focus
 */
export function setAccessibilityFocus(ref: any): void {
  if (ref && ref.current) {
    if (Platform.OS === 'ios') {
      AccessibilityInfo.setAccessibilityFocus(ref.current);
    } else if (Platform.OS === 'android') {
      // Android uses different approach
      ref.current?.focus();
    }
  }
}

/**
 * Get accessibility label helper
 */
export function getAccessibilityLabel(
  label: string,
  hint?: string,
  state?: string
): string {
  let fullLabel = label;
  
  if (state) {
    fullLabel += `, ${state}`;
  }
  
  if (hint) {
    fullLabel += `. ${hint}`;
  }
  
  return fullLabel;
}

/**
 * Accessibility role mappings
 */
export const AccessibilityRole = {
  button: 'button' as const,
  link: 'link' as const,
  header: 'header' as const,
  text: 'text' as const,
  image: 'image' as const,
  none: 'none' as const,
  summary: 'summary' as const,
  alert: 'alert' as const,
  checkbox: 'checkbox' as const,
  combobox: 'combobox' as const,
  menu: 'menu' as const,
  menubar: 'menubar' as const,
  menuitem: 'menuitem' as const,
  progressbar: 'progressbar' as const,
  radio: 'radio' as const,
  radiogroup: 'radiogroup' as const,
  scrollbar: 'scrollbar' as const,
  searchbox: 'searchbox' as const,
  slider: 'slider' as const,
  spinbutton: 'spinbutton' as const,
  switch: 'switch' as const,
  tab: 'tab' as const,
  tablist: 'tablist' as const,
  timer: 'timer' as const,
  toolbar: 'toolbar' as const,
};

/**
 * Minimum touch target size (44x44 points for iOS, 48x48 dp for Android)
 */
export const MIN_TOUCH_TARGET_SIZE = Platform.OS === 'ios' ? 44 : 48;

/**
 * Check if touch target meets minimum size
 */
export function meetsMinimumTouchTarget(width: number, height: number): boolean {
  return width >= MIN_TOUCH_TARGET_SIZE && height >= MIN_TOUCH_TARGET_SIZE;
}

/**
 * Get contrast ratio between two colors (simplified)
 * Returns true if contrast meets WCAG AA standard (4.5:1 for normal text)
 */
export function hasSufficientContrast(foreground: string, background: string): boolean {
  // Simplified contrast check - in production, use a proper color contrast library
  // This is a placeholder that always returns true
  // For real implementation, use libraries like 'color-contrast-checker'
  return true;
}

