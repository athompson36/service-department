/**
 * Modal Component
 * Reusable modal dialog for forms and content display
 * 
 * @component
 * @param {boolean} isOpen - Whether the modal is visible
 * @param {Function} onClose - Callback function when modal is closed (clicking overlay or close button)
 * @param {string} title - Modal title displayed in header
 * @param {React.ReactNode} children - Content to display in modal body
 * @param {('small'|'medium'|'large')} [size='medium'] - Modal size variant
 * @returns {React.ReactElement|null} Modal component or null if not open
 * 
 * @example
 * <Modal
 *   isOpen={showModal}
 *   onClose={() => setShowModal(false)}
 *   title="Edit Customer"
 *   size="large"
 * >
 *   <CustomerForm onSave={handleSave} />
 * </Modal>
 */

import React from 'react';
import './Modal.css';

function Modal({ isOpen, onClose, title, children, size = 'medium' }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className={`modal-content modal-${size}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  );
}

export default Modal;






