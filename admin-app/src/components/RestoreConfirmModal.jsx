/**
 * Restore Confirm Modal Component
 * Confirmation modal for restoring database backups
 * 
 * @component
 * @param {boolean} isOpen - Whether modal is open
 * @param {Object} restoreTarget - Target to restore
 * @param {string} restoreConfirmText - Confirmation text input value
 * @param {Function} onConfirmTextChange - Callback when confirmation text changes
 * @param {Function} onConfirm - Callback when confirmed
 * @param {Function} onCancel - Callback when cancelled
 * @param {boolean} loading - Whether action is loading
 * @returns {React.ReactElement} Restore confirm modal component
 */

import React from 'react';

function RestoreConfirmModal({
  isOpen,
  restoreTarget,
  restoreConfirmText,
  onConfirmTextChange,
  onConfirm,
  onCancel,
  loading,
}) {
  if (!isOpen || !restoreTarget) return null;

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content glass-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>⚠️ Confirm Restore</h2>
          <button className="modal-close" onClick={onCancel}>×</button>
        </div>
        <div className="modal-body">
          <p style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#fff' }}>
            <strong style={{ color: '#f44336' }}>WARNING: This will replace all data!</strong><br />
            You are about to restore <strong>{restoreTarget.name}</strong> from backup:
            <br /><br />
            <code style={{ background: 'rgba(0,0,0,0.3)', padding: '8px', borderRadius: '4px' }}>
              {restoreTarget.backupFile}
            </code>
            <br /><br />
            This action cannot be undone!
          </p>
          <p style={{ marginBottom: '20px', color: '#ccc' }}>
            To confirm, please type "RESTORE" in the box below:
          </p>
          <input
            type="text"
            value={restoreConfirmText}
            onChange={(e) => onConfirmTextChange(e.target.value)}
            placeholder="Type RESTORE to confirm"
            className="confirmation-input"
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: '8px',
              border: '1px solid var(--glass-border)',
              background: 'var(--input-bg)',
              color: 'var(--text-primary)',
              fontSize: '1rem',
            }}
          />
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
            disabled={restoreConfirmText !== 'RESTORE' || loading}
          >
            {loading ? '⏳ Restoring...' : '📥 Restore'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RestoreConfirmModal;

