/**
 * Clear Confirm Modal Component
 * Confirmation modal for clearing database tables
 * 
 * @component
 * @param {boolean} isOpen - Whether modal is open
 * @param {Object} clearTarget - Target table to clear
 * @param {string} clearConfirmText - Confirmation text input value
 * @param {Function} onConfirmTextChange - Callback when confirmation text changes
 * @param {Function} onConfirm - Callback when confirmed
 * @param {Function} onCancel - Callback when cancelled
 * @param {boolean} loading - Whether action is loading
 * @returns {React.ReactElement} Clear confirm modal component
 */

import React from 'react';
import logger from '../services/logger';

const log = logger.withContext('ClearConfirmModal');

function ClearConfirmModal({
  isOpen,
  clearTarget,
  clearConfirmText,
  onConfirmTextChange,
  onConfirm,
  onCancel,
  loading,
}) {
  if (!isOpen || !clearTarget) return null;

  return (
    <div 
      className="modal-overlay" 
      onClick={() => {
        log.debug('Modal overlay clicked, closing');
        onCancel();
      }}
      style={{ zIndex: 10000 }}
    >
      <div 
        className="modal-content glass-card" 
        onClick={(e) => {
          e.stopPropagation();
          log.debug('Modal content clicked, preventing close');
        }}
        style={{ zIndex: 10001 }}
      >
        <div className="modal-header">
          <h2>⚠️ Confirm Clear Database</h2>
          <button 
            className="modal-close"
            onClick={onCancel}
          >
            ×
          </button>
        </div>
        <div className="modal-body">
          <p style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#fff' }}>
            {clearTarget.isCritical ? (
              <>
                <strong style={{ color: '#f44336' }}>WARNING: This is a CRITICAL table!</strong><br />
                You are about to delete <strong>{clearTarget.count.toLocaleString()}</strong> records from the <strong>{clearTarget.name}</strong> table.
                <br /><br />
                This action cannot be undone!
              </>
            ) : (
              <>
                You are about to delete <strong>{clearTarget.count.toLocaleString()}</strong> records from the <strong>{clearTarget.name}</strong> table.
                <br /><br />
                This action cannot be undone!
              </>
            )}
          </p>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '10px', color: '#fff', fontWeight: 'bold' }}>
              Type "DELETE" to confirm:
            </label>
            <input
              type="text"
              value={clearConfirmText}
              onChange={(e) => onConfirmTextChange(e.target.value)}
              placeholder="Type DELETE here"
              style={{
                width: '100%',
                padding: '12px',
                fontSize: '1rem',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                background: 'rgba(255, 255, 255, 0.1)',
                color: '#fff',
              }}
              autoFocus
            />
          </div>
        </div>
        <div className="modal-footer">
          <button
            className="glass-button glass-button-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="glass-button glass-button-danger"
            onClick={onConfirm}
            disabled={clearConfirmText !== 'DELETE' || loading}
          >
            {loading ? '⏳ Clearing...' : '🗑️ Clear Database'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ClearConfirmModal;

