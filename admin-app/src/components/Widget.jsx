/**
 * Widget Component
 * Reusable widget for dashboard
 */

import React from 'react';
import './Widget.css';

function Widget({ title, value, subtitle, icon, color = '#007AFF', onClick, children }) {
  return (
    <div className="widget" onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}>
      <div className="widget-header">
        <div className="widget-icon" style={{ backgroundColor: `${color}20`, color }}>
          {icon}
        </div>
        <div className="widget-title">{title}</div>
      </div>
      <div className="widget-content">
        {children || (
          <>
            <div className="widget-value" style={{ color }}>{value}</div>
            {subtitle && <div className="widget-subtitle">{subtitle}</div>}
          </>
        )}
      </div>
    </div>
  );
}

export default Widget;







