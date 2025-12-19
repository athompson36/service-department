/**
 * Theme Service Tests
 */

import { themeService } from '../../services/themeService';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
global.localStorage = localStorageMock;

// Mock document
Object.defineProperty(document, 'documentElement', {
  value: {
    classList: {
      add: jest.fn(),
      remove: jest.fn(),
      contains: jest.fn(),
    },
  },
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

    it('returns default theme when not set', () => {
      localStorageMock.getItem.mockReturnValue(null);
      expect(themeService.getTheme()).toBe('auto');
    });
  });

  describe('setTheme', () => {
    it('saves theme to localStorage', () => {
      themeService.setTheme('dark');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('theme', 'dark');
    });

    it('applies theme to document', () => {
      themeService.setTheme('dark');
      expect(document.documentElement.classList.add).toHaveBeenCalled();
    });

    it('removes previous theme classes', () => {
      themeService.setTheme('light');
      expect(document.documentElement.classList.remove).toHaveBeenCalled();
    });
  });

  describe('init', () => {
    it('initializes theme on load', () => {
      localStorageMock.getItem.mockReturnValue('dark');
      themeService.init();
      expect(localStorageMock.getItem).toHaveBeenCalledWith('theme');
    });

    it('applies saved theme', () => {
      localStorageMock.getItem.mockReturnValue('light');
      themeService.init();
      expect(document.documentElement.classList.add).toHaveBeenCalled();
    });
  });

  describe('toggleTheme', () => {
    it('toggles between light and dark', () => {
      localStorageMock.getItem.mockReturnValue('light');
      themeService.toggleTheme();
      expect(localStorageMock.setItem).toHaveBeenCalledWith('theme', 'dark');
    });

    it('toggles from dark to light', () => {
      localStorageMock.getItem.mockReturnValue('dark');
      themeService.toggleTheme();
      expect(localStorageMock.setItem).toHaveBeenCalledWith('theme', 'light');
    });
  });
});

