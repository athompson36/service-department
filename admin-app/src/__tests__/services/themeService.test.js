/**
 * Theme Service Tests
 */

import { themeService } from '../../services/themeService';

const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});
global.localStorage = localStorageMock;

const mockRoot = {
  classList: {
    add: jest.fn(),
    remove: jest.fn(),
    contains: jest.fn(),
  },
  setAttribute: jest.fn(),
};

Object.defineProperty(document, 'documentElement', {
  value: mockRoot,
  writable: true,
});

describe('themeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  describe('getTheme', () => {
    it('returns theme from localStorage', () => {
      localStorageMock.getItem.mockReturnValue('dark');
      expect(themeService.getTheme()).toBe('dark');
    });

    it('returns default dark theme when not set', () => {
      localStorageMock.getItem.mockReturnValue(null);
      expect(themeService.getTheme()).toBe('dark');
    });
  });

  describe('setTheme', () => {
    it('saves theme to localStorage under admin_theme key', () => {
      themeService.setTheme('dark');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('admin_theme', 'dark');
    });

    it('applies theme classes and data-theme to documentElement', () => {
      themeService.setTheme('dark');
      expect(mockRoot.classList.add).toHaveBeenCalledWith('theme-dark');
      expect(mockRoot.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
    });

    it('removes previous theme classes when switching to light', () => {
      themeService.setTheme('light');
      expect(mockRoot.classList.add).toHaveBeenCalledWith('theme-light');
      expect(mockRoot.classList.remove).toHaveBeenCalledWith('theme-dark');
    });
  });

  describe('init', () => {
    it('initializes theme on load', () => {
      localStorageMock.getItem.mockReturnValue('dark');
      themeService.init();
      expect(localStorageMock.getItem).toHaveBeenCalledWith('admin_theme');
    });

    it('applies saved light theme', () => {
      localStorageMock.getItem.mockReturnValue('light');
      themeService.init();
      expect(mockRoot.classList.add).toHaveBeenCalledWith('theme-light');
    });
  });

  describe('toggleTheme', () => {
    it('toggles from light to dark', () => {
      localStorageMock.getItem.mockReturnValue('light');
      const next = themeService.toggleTheme();
      expect(next).toBe('dark');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('admin_theme', 'dark');
    });

    it('toggles from dark to light', () => {
      localStorageMock.getItem.mockReturnValue('dark');
      const next = themeService.toggleTheme();
      expect(next).toBe('light');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('admin_theme', 'light');
    });
  });
});
