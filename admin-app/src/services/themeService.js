/**
 * Theme Service
 * Manages dark, light, and system-auto theme switching
 */

import logger from './logger';

const log = logger.withContext('ThemeService');
const THEME_KEY = 'admin_theme';
const THEMES = {
  dark: 'dark',
  light: 'light',
  auto: 'auto',
};

let mediaListenerRegistered = false;

export const themeService = {
  getTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || THEMES.dark;
    } catch {
      return THEMES.dark;
    }
  },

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

  toggleTheme() {
    const current = this.getTheme();
    const resolved =
      current === THEMES.auto && typeof window !== 'undefined' && window.matchMedia
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? THEMES.dark : THEMES.light)
        : current;
    const next = resolved === THEMES.light ? THEMES.dark : THEMES.light;
    this.setTheme(next);
    return next;
  },

  applyTheme(theme) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    let effectiveTheme = theme;

    if (effectiveTheme === THEMES.auto) {
      const prefersDark =
        typeof window !== 'undefined' && window.matchMedia
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
          : true;
      effectiveTheme = prefersDark ? THEMES.dark : THEMES.light;
    }

    if (effectiveTheme === THEMES.light) {
      root.classList.add('theme-light');
      root.classList.remove('theme-dark');
      root.setAttribute('data-theme', 'light');
    } else {
      root.classList.add('theme-dark');
      root.classList.remove('theme-light');
      root.setAttribute('data-theme', 'dark');
    }
  },

  init() {
    const theme = this.getTheme();
    this.applyTheme(theme);

    if (
      !mediaListenerRegistered &&
      typeof window !== 'undefined' &&
      window.matchMedia
    ) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        if (this.getTheme() === THEMES.auto) {
          this.applyTheme(THEMES.auto);
        }
      };
      if (mql.addEventListener) {
        mql.addEventListener('change', onChange);
      } else if (mql.addListener) {
        mql.addListener(onChange);
      }
      mediaListenerRegistered = true;
    }
  },

  getThemes() {
    return THEMES;
  },
};
