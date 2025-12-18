/**
 * Widget Component
 * Reusable dashboard widget for displaying metrics and data
 * 
 * @component
 * @param {string} title - Widget title
 * @param {string|number} [value] - Primary value to display
 * @param {string} [subtitle] - Optional subtitle text
 * @param {string} [icon] - Icon emoji or character
 * @param {string} [color='#007AFF'] - Primary color for widget styling
 * @param {Function} [onClick] - Optional click handler (makes widget clickable)
 * @param {React.ReactNode} [children] - Custom content to render instead of value/subtitle
 * @returns {React.ReactElement} Widget component
 * 
 * @example
 * <Widget
 *   title="Total Customers"
 *   value="1,234"
 *   subtitle="Active"
 *   icon="👥"
 *   color="#34C759"
 *   onClick={() => navigate('/customers')}
 * />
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









