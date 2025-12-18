/**
 * Theme Service
 * Manages theme switching and preferences
 */

import logger from './logger';

const log = logger.withContext('ThemeService');
const THEME_KEY = 'admin_theme';
const THEMES = {
  dark: 'dark',
  light: 'light',
  auto: 'auto', // Follow system preference
};

export const themeService = {
  /**
   * Get current theme
   */
  getTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || THEMES.dark;
    } catch {
      return THEMES.dark;
    }
  },

  /**
   * Set theme
   */
  setTheme(theme) {
    try {
      if (Object.values(THEMES).includes(theme)) {
        localStorage.setItem(THEME_KEY, theme);
        this.applyTheme(theme);
        return true;
      }
    } catch (error) {
      log.error('Error setting theme', error);
    }
    return false;
  },

  /**
   * Apply theme to document
   */
  applyTheme(theme) {
    const root = document.documentElement;
    
    if (theme === THEMES.auto) {
      // Check system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      theme = prefersDark ? THEMES.dark : THEMES.light;
    }

    if (theme === THEMES.light) {
      root.classList.add('theme-light');
      root.classList.remove('theme-dark');
    } else {
      root.classList.add('theme-dark');
      root.classList.remove('theme-light');
    }
  },

  /**
   * Initialize theme on load
   */
  init() {
    const theme = this.getTheme();
    this.applyTheme(theme);
    
    // Listen for system theme changes
    if (theme === THEMES.auto) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        this.applyTheme(THEMES.auto);
      });
    }
  },

  /**
   * Get available themes
   */
  getThemes() {
    return THEMES;
  },
};






