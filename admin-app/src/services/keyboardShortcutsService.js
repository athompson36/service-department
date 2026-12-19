/**
 * Keyboard Shortcuts Service
 * Manages global keyboard shortcuts for the admin dashboard
 */

import logger from './logger';
import { notificationService } from './notificationService';

const log = logger.withContext('KeyboardShortcuts');

const SHORTCUTS = {
  // Navigation
  'g h': { action: 'navigate', path: '/', description: 'Go to Dashboard' },
  'g j': { action: 'navigate', path: '/jobs', description: 'Go to Jobs' },
  'g c': { action: 'navigate', path: '/customers', description: 'Go to Customers' },
  'g q': { action: 'navigate', path: '/quotes', description: 'Go to Quotes' },
  'g i': { action: 'navigate', path: '/invoices', description: 'Go to Invoices' },
  'g e': { action: 'navigate', path: '/employees', description: 'Go to Employees' },
  'g p': { action: 'navigate', path: '/payroll', description: 'Go to Payroll' },
  'g s': { action: 'navigate', path: '/settings', description: 'Go to Settings' },
  'g a': { action: 'navigate', path: '/ai-agents', description: 'Go to AI Agents' },

  // Actions
  'n': { action: 'create', description: 'Create New Item' },
  '?': { action: 'help', description: 'Show Keyboard Shortcuts' },
  '/': { action: 'search', description: 'Focus Search' },
  'esc': { action: 'close', description: 'Close Modal/Dialog' },

  // Theme
  't d': { action: 'theme', theme: 'dark', description: 'Switch to Dark Theme' },
  't l': { action: 'theme', theme: 'light', description: 'Switch to Light Theme' },
  't a': { action: 'theme', theme: 'auto', description: 'Switch to Auto Theme' },
};

class KeyboardShortcutsService {
  constructor() {
    this.shortcuts = new Map();
    this.activeKeys = new Set();
    this.sequence = [];
    this.sequenceTimeout = null;
    this.isEnabled = true;
    this.navigateCallback = null;
    this.createCallback = null;
    this.searchCallback = null;
    this.closeCallback = null;
    this.themeCallback = null;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.initialized = false;

    Object.entries(SHORTCUTS).forEach(([keys, config]) => {
      this.shortcuts.set(keys, config);
    });
  }

  init(options = {}) {
    this.navigateCallback = options.onNavigate;
    this.createCallback = options.onCreate;
    this.searchCallback = options.onSearch;
    this.closeCallback = options.onClose;
    this.themeCallback = options.onThemeChange;

    if (!this.initialized) {
      document.addEventListener('keydown', this.boundKeyDown);
      document.addEventListener('keyup', this.boundKeyUp);
      this.initialized = true;
    }

    log.info('Keyboard shortcuts initialized');
  }

  destroy() {
    if (this.initialized) {
      document.removeEventListener('keydown', this.boundKeyDown);
      document.removeEventListener('keyup', this.boundKeyUp);
      this.initialized = false;
    }
    if (this.sequenceTimeout) {
      clearTimeout(this.sequenceTimeout);
      this.sequenceTimeout = null;
    }
    this.sequence = [];
    this.activeKeys.clear();
  }

  handleKeyDown(event) {
    if (!this.isEnabled) return;

    const target = event.target;
    const isEditable =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    // Only allow Escape while typing in inputs/textareas/selects
    if (isEditable) {
      if (event.key !== 'Escape') {
        return;
      }
    }

    const key = this.getKeyString(event);
    this.activeKeys.add(key);
    this.sequence.push(key);

    if (this.sequenceTimeout) {
      clearTimeout(this.sequenceTimeout);
    }
    this.sequenceTimeout = setTimeout(() => {
      this.sequence = [];
    }, 1000);

    const sequenceStr = this.sequence.join(' ');
    const shortcut = this.shortcuts.get(sequenceStr);

    if (shortcut) {
      event.preventDefault();
      this.executeShortcut(shortcut);
      this.sequence = [];
      if (this.sequenceTimeout) {
        clearTimeout(this.sequenceTimeout);
        this.sequenceTimeout = null;
      }
    }
  }

  handleKeyUp(event) {
    const key = this.getKeyString(event);
    this.activeKeys.delete(key);
  }

  getKeyString(event) {
    const parts = [];
    let key = (event.key || '').toLowerCase();

    if (event.ctrlKey || event.metaKey) parts.push('ctrl');
    if (event.altKey) parts.push('alt');
    // Omit shift modifier for shifted punctuation symbols like '?'
    if (event.shiftKey && key !== '?') parts.push('shift');

    if (key === ' ') key = 'space';
    if (key === 'escape') key = 'esc';
    if (key === 'arrowup') key = '↑';
    if (key === 'arrowdown') key = '↓';
    if (key === 'arrowleft') key = '←';
    if (key === 'arrowright') key = '→';

    parts.push(key);
    return parts.join('+');
  }

  executeShortcut(shortcut) {
    log.debug(`Executing shortcut: ${shortcut.description}`);

    switch (shortcut.action) {
      case 'navigate':
        if (this.navigateCallback) {
          this.navigateCallback(shortcut.path);
        } else {
          window.location.hash = `#${shortcut.path}`;
        }
        break;

      case 'create':
        if (this.createCallback) {
          this.createCallback();
        }
        break;

      case 'search':
        if (this.searchCallback) {
          this.searchCallback();
        } else {
          const searchInput = document.querySelector(
            'input[type="search"], input[placeholder*="Search" i]'
          );
          if (searchInput) {
            searchInput.focus();
          }
        }
        break;

      case 'close':
        if (this.closeCallback) {
          this.closeCallback();
        }
        break;

      case 'theme':
        if (this.themeCallback) {
          this.themeCallback(shortcut.theme);
        }
        break;

      case 'help':
        this.showHelp();
        break;

      default:
        log.warn(`Unknown shortcut action: ${shortcut.action}`);
    }
  }

  showHelp() {
    const summary = Array.from(this.shortcuts.entries())
      .map(([keys, config]) => `${keys}: ${config.description}`)
      .join(' • ');

    notificationService.info(summary, {
      title: 'Keyboard Shortcuts',
      duration: 8000,
    });
  }

  setEnabled(enabled) {
    this.isEnabled = enabled;
  }

  register(keys, config) {
    this.shortcuts.set(keys, config);
  }

  unregister(keys) {
    this.shortcuts.delete(keys);
  }

  getAllShortcuts() {
    return Array.from(this.shortcuts.entries()).map(([keys, config]) => ({
      keys,
      ...config,
    }));
  }
}

export const keyboardShortcutsService = new KeyboardShortcutsService();
export default keyboardShortcutsService;
