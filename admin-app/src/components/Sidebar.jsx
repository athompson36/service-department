/**
 * Sidebar Component
 * Navigation sidebar for the admin dashboard
 */

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import './Sidebar.css';

function Sidebar({ onLogout }) {
  const location = useLocation();

  const menuItems = [
    { path: '/', icon: '📊', label: 'Dashboard' },
    { path: '/health', icon: '🏥', label: 'Health Monitor' },
    { path: '/ai-agents', icon: '🤖', label: 'AI Agents' },
    { path: '/bookkeeping', icon: '📚', label: 'Bookkeeping' },
    { path: '/tax', icon: '💰', label: 'Tax Management' },
    { path: '/compliance', icon: '📋', label: 'Compliance' },
    { path: '/legal', icon: '⚖️', label: 'Legal Aid' },
    { path: '/sync', icon: '🔄', label: 'Sync Management' },
    { path: '/jobs', icon: '🔧', label: 'Jobs' },
    { path: '/customers', icon: '👥', label: 'Customers' },
    { path: '/employees', icon: '👷', label: 'Employees' },
    { path: '/materials', icon: '📦', label: 'Materials' },
    { path: '/quotes', icon: '💰', label: 'Quotes' },
    { path: '/time-cards', icon: '⏰', label: 'Time Cards' },
    { path: '/payroll', icon: '💰', label: 'Payroll' },
    { path: '/employee-bank-accounts', icon: '🏦', label: 'Bank Accounts' },
    { path: '/emails', icon: '📧', label: 'Emails' },
    { path: '/scheduling', icon: '📅', label: 'Schedule' },
    { path: '/invoices', icon: '🧾', label: 'Invoices' },
    { path: '/payments', icon: '💳', label: 'Payments' },
    { path: '/reports', icon: '📊', label: 'Reports' },
    { path: '/system-utilities', icon: '🛠️', label: 'System Utilities' },
    { path: '/settings', icon: '⚙️', label: 'Settings' },
  ];

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h1>Service Department</h1>
        <p className="subtitle">Admin Dashboard</p>
      </div>
      
      <nav className="sidebar-nav">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button onClick={onLogout} className="logout-button">
          <span>🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

export default Sidebar;

