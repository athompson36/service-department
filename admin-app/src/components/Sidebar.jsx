/**
 * Sidebar Component
 * Grouped, searchable, accessible navigation sidebar for the admin dashboard
 */

import React, { useState, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { themeService } from '../services/themeService';
import './Sidebar.css';

const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { path: '/', icon: '📊', label: 'Dashboard', testId: 'nav-dashboard' },
      { path: '/health', icon: '🩺', label: 'Health Monitor', testId: 'nav-health' },
      { path: '/reports', icon: '📈', label: 'Reports', testId: 'nav-reports' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { path: '/jobs', icon: '🔧', label: 'Jobs', testId: 'nav-jobs' },
      { path: '/customers', icon: '👥', label: 'Customers', testId: 'nav-customers' },
      { path: '/scheduling', icon: '📅', label: 'Schedule', testId: 'nav-scheduling' },
      { path: '/quotes', icon: '📝', label: 'Quotes', testId: 'nav-quotes' },
      { path: '/materials', icon: '📦', label: 'Materials', testId: 'nav-materials' },
      { path: '/emails', icon: '📧', label: 'Emails', testId: 'nav-emails' },
    ],
  },
  {
    title: 'Finance & Payroll',
    items: [
      { path: '/invoices', icon: '🧾', label: 'Invoices', testId: 'nav-invoices' },
      { path: '/payments', icon: '💳', label: 'Payments', testId: 'nav-payments' },
      { path: '/bookkeeping', icon: '📚', label: 'Bookkeeping', testId: 'nav-bookkeeping' },
      { path: '/tax', icon: '🏛️', label: 'Tax Management', testId: 'nav-tax' },
      { path: '/payroll', icon: '💵', label: 'Payroll', testId: 'nav-payroll' },
      { path: '/employee-bank-accounts', icon: '🏦', label: 'Bank Accounts', testId: 'nav-bank-accounts' },
    ],
  },
  {
    title: 'People & Compliance',
    items: [
      { path: '/employees', icon: '👷', label: 'Employees', testId: 'nav-employees' },
      { path: '/time-cards', icon: '⏱️', label: 'Time Cards', testId: 'nav-time-cards' },
      { path: '/compliance', icon: '📋', label: 'Compliance', testId: 'nav-compliance' },
      { path: '/legal', icon: '⚖️', label: 'Legal Aid', testId: 'nav-legal' },
    ],
  },
  {
    title: 'AI & System',
    items: [
      { path: '/ai-agents', icon: '🤖', label: 'AI Agents', testId: 'nav-ai-agents' },
      { path: '/sync', icon: '🔄', label: 'Sync Management', testId: 'nav-sync' },
      { path: '/system-utilities', icon: '🛠️', label: 'System Utilities', testId: 'nav-system-utilities' },
      { path: '/settings', icon: '⚙️', label: 'Settings', testId: 'nav-settings' },
    ],
  },
];

function Sidebar({ betaUser, onLogout }) {
  const location = useLocation();
  const [navFilter, setNavFilter] = useState('');
  const [currentTheme, setCurrentTheme] = useState(() => themeService.getTheme());

  const filteredSections = useMemo(() => {
    const q = navFilter.trim().toLowerCase();
    if (!q) return NAV_SECTIONS;
    return NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          section.title.toLowerCase().includes(q)
      ),
    })).filter((section) => section.items.length > 0);
  }, [navFilter]);

  const handleToggleTheme = () => {
    const next = themeService.toggleTheme();
    setCurrentTheme(next);
  };

  return (
    <aside className="sidebar" aria-label="Sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <div className="sidebar-brand-title">Service Department</div>
          <p className="subtitle">
            {betaUser
              ? `FS-Tech Beta · ${betaUser.displayName || betaUser.username}`
              : 'Admin Dashboard'}
          </p>
        </div>
        <div className="sidebar-filter-wrap">
          <input
            type="search"
            className="sidebar-filter-input"
            data-testid="sidebar-filter"
            aria-label="Filter navigation"
            placeholder="Filter menu..."
            value={navFilter}
            onChange={(e) => setNavFilter(e.target.value)}
          />
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Primary navigation">
        {filteredSections.map((section) => (
          <div key={section.title} className="sidebar-section">
            <div className="sidebar-section-label">{section.title}</div>
            {section.items.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  data-testid={item.testId}
                  aria-current={isActive ? 'page' : undefined}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
        {filteredSections.length === 0 && (
          <div className="sidebar-empty">No matching pages</div>
        )}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          onClick={handleToggleTheme}
          className="theme-quick-toggle"
          data-testid="quick-theme-toggle"
          aria-label="Toggle color theme"
          title="Switch between Dark and Light themes"
        >
          <span aria-hidden="true">{currentTheme === 'light' ? '🌙' : '☀️'}</span>
          <span>{currentTheme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="logout-button"
          data-testid="logout-button"
        >
          <span aria-hidden="true">🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
