/**
 * Responsive Design Utilities
 * Helpers for responsive design and breakpoint management
 */

/**
 * Breakpoints (matching common device sizes)
 */
export const BREAKPOINTS = {
  xs: 0,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

/**
 * Get current breakpoint based on window width
 * @returns {string} Current breakpoint name
 */
export function getCurrentBreakpoint() {
  const width = window.innerWidth;
  
  if (width >= BREAKPOINTS['2xl']) return '2xl';
  if (width >= BREAKPOINTS.xl) return 'xl';
  if (width >= BREAKPOINTS.lg) return 'lg';
  if (width >= BREAKPOINTS.md) return 'md';
  if (width >= BREAKPOINTS.sm) return 'sm';
  return 'xs';
}

/**
 * Check if current width matches breakpoint
 * @param {string} breakpoint - Breakpoint name
 * @param {string} direction - 'up' (>=) or 'down' (<=)
 * @returns {boolean}
 */
export function matchesBreakpoint(breakpoint, direction = 'up') {
  const width = window.innerWidth;
  const breakpointValue = BREAKPOINTS[breakpoint];
  
  if (!breakpointValue) {
    console.warn(`Unknown breakpoint: ${breakpoint}`);
    return false;
  }
  
  if (direction === 'up') {
    return width >= breakpointValue;
  } else {
    return width <= breakpointValue;
  }
}

/**
 * Check if screen is mobile
 * @returns {boolean}
 */
export function isMobile() {
  return matchesBreakpoint('md', 'down');
}

/**
 * Check if screen is tablet
 * @returns {boolean}
 */
export function isTablet() {
  return matchesBreakpoint('md', 'up') && matchesBreakpoint('lg', 'down');
}

/**
 * Check if screen is desktop
 * @returns {boolean}
 */
export function isDesktop() {
  return matchesBreakpoint('lg', 'up');
}

/**
 * Hook-like function to watch window resize
 * @param {Function} callback - Callback function
 * @returns {Function} Cleanup function
 */
export function watchResize(callback) {
  const handleResize = () => {
    callback({
      width: window.innerWidth,
      height: window.innerHeight,
      breakpoint: getCurrentBreakpoint(),
      isMobile: isMobile(),
      isTablet: isTablet(),
      isDesktop: isDesktop(),
    });
  };

  window.addEventListener('resize', handleResize);
  handleResize(); // Call immediately

  return () => {
    window.removeEventListener('resize', handleResize);
  };
}

/**
 * Get responsive value based on breakpoint
 * @param {Object} values - Object with breakpoint keys
 * @param {*} defaultValue - Default value if no match
 * @returns {*} Matched value
 */
export function getResponsiveValue(values, defaultValue = null) {
  const breakpoint = getCurrentBreakpoint();
  
  // Try to find value for current breakpoint or smaller
  const breakpointOrder = ['2xl', 'xl', 'lg', 'md', 'sm', 'xs'];
  const currentIndex = breakpointOrder.indexOf(breakpoint);
  
  for (let i = currentIndex; i < breakpointOrder.length; i++) {
    const bp = breakpointOrder[i];
    if (values[bp] !== undefined) {
      return values[bp];
    }
  }
  
  return defaultValue;
}

/**
 * Media query helper
 * @param {string} query - Media query string
 * @returns {MediaQueryList}
 */
export function matchMedia(query) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return { matches: false };
  }
  return window.matchMedia(query);
}

