/**
 * Bundle Optimization Utilities
 * Helpers for reducing bundle size and improving performance
 */

/**
 * Dynamic import helper for conditional loading
 */
export async function dynamicImport<T>(
  modulePath: string,
  condition: boolean = true
): Promise<T | null> {
  if (!condition) {
    return null;
  }

  try {
    const module = await import(modulePath);
    return module.default || module;
  } catch (error) {
    console.warn(`Failed to dynamically import ${modulePath}:`, error);
    return null;
  }
}

/**
 * Lazy load heavy dependencies
 */
export const lazyDependencies = {
  /**
   * Load chart library only when needed
   */
  async loadCharts() {
    return await dynamicImport('react-native-chart-kit');
  },

  /**
   * Load PDF library only when needed
   */
  async loadPDF() {
    return await dynamicImport('react-native-pdf');
  },

  /**
   * Load image manipulation only when needed
   */
  async loadImageManipulator() {
    return await dynamicImport('expo-image-manipulator');
  },
};

/**
 * Tree-shaking helper: Only import what you need
 */
export function importOnly<T>(
  module: any,
  keys: string[]
): Partial<T> {
  const result: any = {};
  keys.forEach(key => {
    if (module[key]) {
      result[key] = module[key];
    }
  });
  return result;
}

/**
 * Memoize expensive computations
 */
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  keyFn?: (...args: Parameters<T>) => string
): T {
  const cache = new Map<string, ReturnType<T>>();

  return ((...args: Parameters<T>) => {
    const key = keyFn ? keyFn(...args) : JSON.stringify(args);
    
    if (cache.has(key)) {
      return cache.get(key)!;
    }

    const result = fn(...args);
    cache.set(key, result);
    return result;
  }) as T;
}

/**
 * Debounce function calls
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number = 300
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

/**
 * Throttle function calls
 */
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  limit: number = 1000
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

