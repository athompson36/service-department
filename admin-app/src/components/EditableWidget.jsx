/**
 * Editable Widget Component
 * Widget with edit controls and drag-and-drop support
 */

import React, { useState } from 'react';
import Widget from './Widget';
import './EditableWidget.css';

function EditableWidget({
  widget,
  isEditMode,
  onEdit,
  onDelete,
  onResize,
  onMove,
  children,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e) => {
    if (!isEditMode) return;
    setIsDragging(true);
    setDragStart({
      x: e.clientX - widget.position.x,
      y: e.clientY - widget.position.y,
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !isEditMode) return;
    const newX = Math.max(0, e.clientX - dragStart.x);
    const newY = Math.max(0, e.clientY - dragStart.y);
    if (onMove) {
      onMove(widget.id, { x: newX, y: newY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  React.useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging]);

  return (
    <div
      className={`editable-widget ${isEditMode ? 'edit-mode' : ''} ${isDragging ? 'dragging' : ''}`}
      style={{
        gridColumn: `span ${widget.size.width}`,
        gridRow: `span ${widget.size.height}`,
      }}
      onMouseDown={handleMouseDown}
    >
      {isEditMode && (
        <div className="widget-edit-controls">
          <button
            className="widget-edit-button"
            onClick={() => onEdit(widget)}
            title="Edit widget"
          >
            ✏️
          </button>
          <button
            className="widget-delete-button"
            onClick={() => onDelete(widget.id)}
            title="Delete widget"
          >
            🗑️
          </button>
          <div className="widget-resize-handle" title="Resize widget">
            <div className="resize-handle-corner"></div>
          </div>
        </div>
      )}
      <div className="widget-wrapper">
        <div className="widget-header">
          <div className="widget-icon" style={{ backgroundColor: `${widget.color}20`, color: widget.color }}>
            {widget.icon}
          </div>
          <div className="widget-title">{widget.title}</div>
        </div>
        <div className="widget-content">
          {children}
        </div>
      </div>
    </div>
  );
}

export default EditableWidget;

