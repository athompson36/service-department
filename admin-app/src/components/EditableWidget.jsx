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
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [resizeStart, setResizeStart] = useState({ width: 0, height: 0, x: 0, y: 0 });

  const handleMouseDown = (e) => {
    if (!isEditMode) return;
    // Check if clicking on resize handle
    if (e.target.closest('.widget-resize-handle')) {
      setIsResizing(true);
      setResizeStart({
        width: widget.size.width,
        height: widget.size.height,
        x: e.clientX,
        y: e.clientY,
      });
      e.stopPropagation();
      return;
    }
    setIsDragging(true);
    setDragStart({
      x: e.clientX - widget.position.x,
      y: e.clientY - widget.position.y,
    });
  };

  const handleMouseMove = (e) => {
    if (isResizing && isEditMode) {
      const deltaX = e.clientX - resizeStart.x;
      const deltaY = e.clientY - resizeStart.y;
      
      // Calculate new size (approximate - 1 column = ~100px, 1 row = ~100px)
      const columnSize = 100;
      const rowSize = 100;
      
      const newWidth = Math.max(1, Math.min(4, Math.round((resizeStart.width * columnSize + deltaX) / columnSize)));
      const newHeight = Math.max(1, Math.min(4, Math.round((resizeStart.height * rowSize + deltaY) / rowSize)));
      
      if (onResize && (newWidth !== widget.size.width || newHeight !== widget.size.height)) {
        onResize(widget.id, { width: newWidth, height: newHeight });
      }
    } else if (isDragging && isEditMode) {
      const newX = Math.max(0, e.clientX - dragStart.x);
      const newY = Math.max(0, e.clientY - dragStart.y);
      if (onMove) {
        onMove(widget.id, { x: newX, y: newY });
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizing(false);
  };

  React.useEffect(() => {
    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizing, widget]);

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
            onClick={(e) => {
              e.stopPropagation();
              onEdit(widget);
            }}
            title="Edit widget"
          >
            ✏️
          </button>
          <button
            className="widget-delete-button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(widget.id);
            }}
            title="Delete widget"
          >
            🗑️
          </button>
          <div 
            className={`widget-resize-handle ${isResizing ? 'resizing' : ''}`}
            title="Resize widget"
            onMouseDown={(e) => {
              e.stopPropagation();
              handleMouseDown(e);
            }}
          >
            <div className="resize-handle-corner">↘</div>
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

