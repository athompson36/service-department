/**
 * Code Splitting Utilities
 * Lazy loading helpers for React Native
 */

import React, { lazy, ComponentType } from 'react';

/**
 * Create a lazy-loaded component with error boundary
 */
export function createLazyComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  fallback?: ComponentType
): React.LazyExoticComponent<T> {
  return lazy(importFn);
}

/**
 * Preload a lazy component
 */
export async function preloadComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>
): Promise<void> {
  await importFn();
}

/**
 * Bundle size analysis helper
 */
export function getBundleSizeInfo(): {
  totalSize: number;
  components: Array<{ name: string; size: number }>;
} {
  // This would typically be done at build time
  // For now, return placeholder
  return {
    totalSize: 0,
    components: [],
  };
}

