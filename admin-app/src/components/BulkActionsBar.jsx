/**
 * BulkActionsBar Component
 * Toolbar for bulk operations on selected items
 */

import React from 'react';
import './BulkActionsBar.css';

function BulkActionsBar({ 
  selectedCount, 
  totalCount,
  onSelectAll,
  onDeselectAll,
  onBulkDelete,
  onBulkUpdate,
  onBulkExport,
  isAllSelected = false,
  isIndeterminate = false
}) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div className="bulk-actions-bar">
      <div className="bulk-actions-info">
        <label className="bulk-select-all">
          <input
            type="checkbox"
            checked={isAllSelected}
            ref={(input) => {
              if (input) input.indeterminate = isIndeterminate;
            }}
            onChange={(e) => {
              if (e.target.checked) {
                onSelectAll?.();
              } else {
                onDeselectAll?.();
              }
            }}
          />
          <span className="bulk-count">
            {selectedCount} of {totalCount} selected
          </span>
        </label>
      </div>
      
      <div className="bulk-actions-buttons">
        {onBulkUpdate && (
          <button
            onClick={onBulkUpdate}
            className="glass-button glass-button-secondary bulk-action-button"
            title="Bulk Update"
          >
            ✏️ Update
          </button>
        )}
        {onBulkExport && (
          <button
            onClick={onBulkExport}
            className="glass-button glass-button-secondary bulk-action-button"
            title="Export Selected"
          >
            📥 Export
          </button>
        )}
        {onBulkDelete && (
          <button
            onClick={onBulkDelete}
            className="glass-button glass-button-danger bulk-action-button"
            title="Delete Selected"
          >
            🗑️ Delete
          </button>
        )}
      </div>
    </div>
  );
}

export default BulkActionsBar;

