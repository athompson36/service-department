/**
 * Keyboard Shortcuts Help Component
 * Displays a modal with all available keyboard shortcuts
 */

import React from 'react';
import { keyboardShortcutsService } from '../services/keyboardShortcutsService';
import './KeyboardShortcutsHelp.css';

function KeyboardShortcutsHelp({ onClose }) {
  const shortcuts = keyboardShortcutsService.getAllShortcuts();
  
  // Group shortcuts by category
  const grouped = {
    Navigation: shortcuts.filter(s => s.action === 'navigate'),
    Actions: shortcuts.filter(s => ['create', 'search', 'close'].includes(s.action)),
    Theme: shortcuts.filter(s => s.action === 'theme'),
    Help: shortcuts.filter(s => s.action === 'help'),
  };

  const formatKeys = (keys) => {
    return keys.split(' ').map(key => (
      <kbd key={key} className="shortcut-key">{key}</kbd>
    ));
  };

  return (
    <div className="keyboard-shortcuts-help-overlay" onClick={onClose}>
      <div className="keyboard-shortcuts-help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="keyboard-shortcuts-help-header">
          <h2>Keyboard Shortcuts</h2>
          <button className="close-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        
        <div className="keyboard-shortcuts-help-content">
          {Object.entries(grouped).map(([category, items]) => (
            items.length > 0 && (
              <div key={category} className="shortcut-category">
                <h3>{category}</h3>
                <div className="shortcut-list">
                  {items.map((shortcut, index) => (
                    <div key={index} className="shortcut-item">
                      <div className="shortcut-keys">
                        {formatKeys(shortcut.keys)}
                      </div>
                      <div className="shortcut-description">
                        {shortcut.description}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          ))}
        </div>
        
        <div className="keyboard-shortcuts-help-footer">
          <p>Press <kbd>?</kbd> or <kbd>Esc</kbd> to close</p>
        </div>
      </div>
    </div>
  );
}

export default KeyboardShortcutsHelp;

