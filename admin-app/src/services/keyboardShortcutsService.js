/**
 * Keyboard Shortcuts Service
 * Manages global keyboard shortcuts for the admin dashboard
 */

import logger from './logger';
import { notificationService } from './notificationService';

const log = logger.withContext('KeyboardShortcuts');

// Shortcut definitions
const SHORTCUTS = {
  // Navigation
  'g h': { action: 'navigate', path: '/', description: 'Go to Home' },
  'g j': { action: 'navigate', path: '/jobs', description: 'Go to Jobs' },
  'g c': { action: 'navigate', path: '/customers', description: 'Go to Customers' },
  'g q': { action: 'navigate', path: '/quotes', description: 'Go to Quotes' },
  'g i': { action: 'navigate', path: '/invoices', description: 'Go to Invoices' },
  'g e': { action: 'navigate', path: '/employees', description: 'Go to Employees' },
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
    
    // Initialize shortcuts
    Object.entries(SHORTCUTS).forEach(([keys, config]) => {
      this.shortcuts.set(keys, config);
    });
  }

  /**
   * Initialize keyboard shortcuts
   */
  init(options = {}) {
    this.navigateCallback = options.onNavigate;
    this.createCallback = options.onCreate;
    this.searchCallback = options.onSearch;
    this.closeCallback = options.onClose;
    this.themeCallback = options.onThemeChange;
    
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
    document.addEventListener('keyup', this.handleKeyUp.bind(this));
    
    log.info('Keyboard shortcuts initialized');
  }

  /**
   * Handle keydown events
   */
  handleKeyDown(event) {
    if (!this.isEnabled) return;
    
    // Ignore shortcuts when typing in inputs, textareas, or contenteditable
    if (
      event.target.tagName === 'INPUT' ||
      event.target.tagName === 'TEXTAREA' ||
      event.target.isContentEditable
    ) {
      // Allow escape and some shortcuts even in inputs
      if (event.key === 'Escape' || (event.key === '/' && event.target.type !== 'search')) {
        // Continue processing
      } else {
        return;
      }
    }

    const key = this.getKeyString(event);
    this.activeKeys.add(key);
    this.sequence.push(key);
    
    // Clear sequence after 1 second of inactivity
    if (this.sequenceTimeout) {
      clearTimeout(this.sequenceTimeout);
    }
    this.sequenceTimeout = setTimeout(() => {
      this.sequence = [];
    }, 1000);

    // Check for matching shortcut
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

  /**
   * Handle keyup events
   */
  handleKeyUp(event) {
    const key = this.getKeyString(event);
    this.activeKeys.delete(key);
  }

  /**
   * Get normalized key string
   */
  getKeyString(event) {
    const parts = [];
    
    if (event.ctrlKey || event.metaKey) parts.push('ctrl');
    if (event.altKey) parts.push('alt');
    if (event.shiftKey) parts.push('shift');
    
    // Normalize key
    let key = event.key.toLowerCase();
    if (key === ' ') key = 'space';
    if (key === 'escape') key = 'esc';
    if (key === 'arrowup') key = '↑';
    if (key === 'arrowdown') key = '↓';
    if (key === 'arrowleft') key = '←';
    if (key === 'arrowright') key = '→';
    
    parts.push(key);
    return parts.join('+');
  }

  /**
   * Execute a shortcut action
   */
  executeShortcut(shortcut) {
    log.debug(`Executing shortcut: ${shortcut.description}`);
    
    switch (shortcut.action) {
      case 'navigate':
        if (this.navigateCallback) {
          this.navigateCallback(shortcut.path);
        } else {
          window.location.hash = shortcut.path;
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
          // Try to find search input
          const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search" i]');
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

  /**
   * Show keyboard shortcuts help
   */
  showHelp() {
    const shortcutsList = Array.from(this.shortcuts.entries())
      .map(([keys, config]) => ({
        keys: keys.split(' ').map(k => `<kbd>${k}</kbd>`).join(' '),
        description: config.description,
      }))
      .sort((a, b) => a.description.localeCompare(b.description));

    const helpHtml = `
      <div style="padding: 20px; max-width: 600px;">
        <h2 style="margin-top: 0;">Keyboard Shortcuts</h2>
        <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 10px;">
          ${shortcutsList.map(s => `
            <div style="font-weight: 600;">${s.keys}</div>
            <div>${s.description}</div>
          `).join('')}
        </div>
        <p style="margin-top: 20px; color: #666; font-size: 0.9em;">
          Press <kbd>?</kbd> again to close this help.
        </p>
      </div>
    `;

    notificationService.info(helpHtml, { duration: 10000, html: true });
  }

  /**
   * Enable/disable shortcuts
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
  }

  /**
   * Register a custom shortcut
   */
  register(keys, config) {
    this.shortcuts.set(keys, config);
  }

  /**
   * Unregister a shortcut
   */
  unregister(keys) {
    this.shortcuts.delete(keys);
  }

  /**
   * Get all shortcuts
   */
  getAllShortcuts() {
    return Array.from(this.shortcuts.entries()).map(([keys, config]) => ({
      keys,
      ...config,
    }));
  }
}

// Export singleton instance
export const keyboardShortcutsService = new KeyboardShortcutsService();
export default keyboardShortcutsService;

