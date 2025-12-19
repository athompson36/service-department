/**
 * Settings Page
 * Admin configuration and settings
 */

import React, { useState, useEffect } from 'react';
import { themeService } from '../services/themeService';
import { notificationService } from '../services/notificationService';
import { dashboardService } from '../services/dashboardService';
import './SettingsPage.css';

function SettingsPage({ apiKey }) {
  const [apiBaseUrl, setApiBaseUrl] = useState('http://192.168.4.100:4000/api/v1');
  const [theme, setTheme] = useState(themeService.getTheme());
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);

  useEffect(() => {
    const savedUrl = localStorage.getItem('admin_api_base_url');
    if (savedUrl) {
      setApiBaseUrl(savedUrl);
    }
  }, []);

  const handleSaveApiUrl = () => {
    localStorage.setItem('admin_api_base_url', apiBaseUrl);
    setSaved(true);
    notificationService.success('API URL saved successfully');
    setTimeout(() => setSaved(false), 2000);
  };

  const handleThemeChange = (newTheme) => {
    if (themeService.setTheme(newTheme)) {
      setTheme(newTheme);
      notificationService.success(`Theme changed to ${newTheme}`);
    }
  };

  const handleExportSettings = () => {
    try {
      setExporting(true);
      const settings = {
        apiBaseUrl,
        theme,
        dashboardConfig: localStorage.getItem('dashboard_config'),
        timestamp: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `admin-settings-${Date.now()}.json`;
      link.click();
      URL.revokeObjectURL(url);
      notificationService.success('Settings exported successfully');
    } catch (error) {
      notificationService.error('Failed to export settings');
    } finally {
      setExporting(false);
    }
  };

  const handleImportSettings = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const settings = JSON.parse(e.target.result);
        if (settings.apiBaseUrl) setApiBaseUrl(settings.apiBaseUrl);
        if (settings.theme) handleThemeChange(settings.theme);
        if (settings.dashboardConfig) {
          localStorage.setItem('dashboard_config', settings.dashboardConfig);
        }
        notificationService.success('Settings imported successfully');
      } catch (error) {
        notificationService.error('Failed to import settings: Invalid file format');
      }
    };
    reader.readAsText(file);
    event.target.value = ''; // Reset input
  };

  const handleResetDashboard = async () => {
    if (confirm('Are you sure you want to reset the dashboard to default? This cannot be undone.')) {
      try {
        await dashboardService.resetConfig();
        notificationService.success('Dashboard reset to default');
      } catch (error) {
        notificationService.error('Failed to reset dashboard');
      }
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="settings-container">
        {/* API Configuration */}
        <div className="settings-section glass-card">
          <h2>API Configuration</h2>
          <div className="form-group">
            <label>API Base URL</label>
            <input
              type="text"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="http://192.168.4.100:4000/api/v1"
            />
            <button onClick={handleSaveApiUrl} className="save-button">
              {saved ? '✓ Saved' : 'Save'}
            </button>
          </div>
        </div>

        {/* Appearance */}
        <div className="settings-section glass-card">
          <h2>Appearance</h2>
          <div className="form-group">
            <label>Theme</label>
            <div className="theme-selector">
              {Object.entries(themeService.getThemes()).map(([key, value]) => (
                <button
                  key={key}
                  className={`theme-option ${theme === value ? 'active' : ''}`}
                  onClick={() => handleThemeChange(value)}
                >
                  {value === 'dark' && '🌙 Dark'}
                  {value === 'light' && '☀️ Light'}
                  {value === 'auto' && '🔄 Auto'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dashboard Settings */}
        <div className="settings-section glass-card">
          <h2>Dashboard</h2>
          <div className="form-group">
            <label>Dashboard Configuration</label>
            <div className="button-group">
              <button onClick={handleResetDashboard} className="danger-button">
                Reset to Default
              </button>
            </div>
          </div>
        </div>

        {/* Import/Export */}
        <div className="settings-section glass-card">
          <h2>Import & Export</h2>
          <div className="form-group">
            <label>Settings Management</label>
            <div className="button-group">
              <button 
                onClick={handleExportSettings} 
                className="secondary-button"
                disabled={exporting}
              >
                {exporting ? 'Exporting...' : 'Export Settings'}
              </button>
              <label className="import-button">
                Import Settings
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportSettings}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* User Preferences */}
        <div className="settings-section glass-card">
          <h2>User Preferences</h2>
          <div className="form-group">
            <label>
              <input type="checkbox" defaultChecked />
              Show notifications
            </label>
            <label>
              <input type="checkbox" defaultChecked />
              Auto-refresh dashboard
            </label>
            <label>
              <input type="checkbox" />
              Enable sound notifications
            </label>
            <label>
              <input type="checkbox" defaultChecked />
              Remember window position
            </label>
          </div>
        </div>

        {/* About */}
        <div className="settings-section glass-card">
          <h2>About</h2>
          <div className="about-content">
            <p><strong>Service Department Admin Dashboard</strong></p>
            <p>Version 1.0.0</p>
            <p>Native macOS application for comprehensive system administration.</p>
            <div className="about-links">
              <a href="#" onClick={(e) => { e.preventDefault(); notificationService.info('Documentation coming soon'); }}>Documentation</a>
              <a href="#" onClick={(e) => { e.preventDefault(); notificationService.info('Support coming soon'); }}>Support</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;




