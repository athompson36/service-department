/**
 * Database Overview Component
 * Displays database status overview cards
 * 
 * @component
 * @param {Object} dbStatus - Database status object
 * @param {Function} getStatusColor - Function to get status color
 * @returns {React.ReactElement} Database overview component
 */

import React from 'react';
import './DatabaseOverview.css';

function DatabaseOverview({ dbStatus, getStatusColor }) {
  const totalRecords = dbStatus?.tables?.reduce((sum, table) => sum + (table.count || 0), 0) || 0;

  return (
    <div className="database-overview">
      <div className="overview-card">
        <div className="overview-label">Overall Status</div>
        <div 
          className="overview-value"
          style={{ color: getStatusColor(dbStatus?.overall) }}
        >
          {dbStatus?.overall?.toUpperCase() || 'UNKNOWN'}
        </div>
      </div>
      <div className="overview-card">
        <div className="overview-label">Total Tables</div>
        <div className="overview-value">{dbStatus?.tables?.length || 0}</div>
      </div>
      <div className="overview-card">
        <div className="overview-label">Total Records</div>
        <div className="overview-value">{totalRecords}</div>
      </div>
    </div>
  );
}

export default DatabaseOverview;

