/**
 * Settings Page
 * Admin configuration, appearance, and persisted user preferences
 */

import React, { useState, useEffect } from 'react';
import { themeService } from '../services/themeService';
import { notificationService } from '../services/notificationService';
import { dashboardService } from '../services/dashboardService';
import configService from '../services/configService';
import apiService from '../services/apiService';
import './SettingsPage.css';

const PREFS_KEY = 'admin_user_preferences';
const DEFAULT_PREFS = {
  showNotifications: true,
  autoRefreshDashboard: true,
  enableSoundNotifications: false,
  rememberWindowPosition: true,
};

function loadPreferences() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function SettingsPage({ apiKey }) {
  const [apiBaseUrl, setApiBaseUrl] = useState(() => configService.getApiBaseUrl());
  const [theme, setTheme] = useState(() => themeService.getTheme());
  const [prefs, setPrefs] = useState(() => loadPreferences());
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (apiKey) {
      apiService.setApiKey(apiKey);
    }
    configService.init().then(() => {
      setApiBaseUrl(configService.getApiBaseUrl());
    }).catch(() => {});
  }, [apiKey]);

  const handleSaveApiUrl = async () => {
    const normalized = apiBaseUrl.trim().replace(/\/+$/, '');
    if (!normalized) {
      notificationService.warning('Please enter a valid API Base URL');
      return;
    }
    await configService.setApiBaseUrl(normalized);
    await apiService.updateApiBaseUrl(normalized);
    setApiBaseUrl(normalized);
    setSaved(true);
    notificationService.success('API URL saved and applied');
    setTimeout(() => setSaved(false), 2000);
  };

  const handleThemeChange = (newTheme) => {
    if (themeService.setTheme(newTheme)) {
      setTheme(newTheme);
      notificationService.success(`Theme changed to ${newTheme}`);
    }
  };

  const handlePrefChange = (key) => (e) => {
    const updated = { ...prefs, [key]: e.target.checked };
    setPrefs(updated);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  };

  const handleExportSettings = () => {
    try {
      setExporting(true);
      const settings = {
        apiBaseUrl,
        theme,
        preferences: prefs,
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
    } catch (_error) {
      notificationService.error('Failed to export settings');
    } finally {
      setExporting(false);
    }
  };

  const handleImportSettings = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const settings = JSON.parse(e.target.result);
        if (settings.apiBaseUrl) {
          setApiBaseUrl(settings.apiBaseUrl);
          await configService.setApiBaseUrl(settings.apiBaseUrl);
          await apiService.updateApiBaseUrl(settings.apiBaseUrl);
        }
        if (settings.theme) handleThemeChange(settings.theme);
        if (settings.preferences) {
          const merged = { ...DEFAULT_PREFS, ...settings.preferences };
          setPrefs(merged);
          localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
        }
        if (settings.dashboardConfig) {
          localStorage.setItem('dashboard_config', settings.dashboardConfig);
        }
        notificationService.success('Settings imported successfully');
      } catch (_error) {
        notificationService.error('Failed to import settings: Invalid file format');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleResetDashboard = async () => {
    if (window.confirm('Are you sure you want to reset the dashboard to default? This cannot be undone.')) {
      try {
        await dashboardService.resetConfig();
        notificationService.success('Dashboard reset to default');
      } catch (_error) {
        notificationService.error('Failed to reset dashboard');
      }
    }
  };

  return (
    <div className="settings-page" data-testid="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="settings-container">
        <div className="settings-section glass-card">
          <h2>API Configuration</h2>
          <div className="form-group">
            <label htmlFor="settings-api-url">API Base URL</label>
            <input
              id="settings-api-url"
              type="url"
              data-testid="settings-api-url-input"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="http://localhost:4000/api/v1"
            />
            <button
              type="button"
              onClick={handleSaveApiUrl}
              className="save-button"
              data-testid="settings-save-url-button"
            >
              {saved ? '✓ Saved' : 'Save'}
            </button>
          </div>
        </div>

        <div className="settings-section glass-card">
          <h2>Appearance</h2>
          <div className="form-group">
            <label>Theme</label>
            <div className="theme-selector">
              {Object.entries(themeService.getThemes()).map(([key, value]) => (
                <button
                  type="button"
                  key={key}
                  data-testid={`theme-option-${value}`}
                  className={`theme-option ${theme === value ? 'active' : ''}`}
                  aria-pressed={theme === value}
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

        <div className="settings-section glass-card">
          <h2>Dashboard</h2>
          <div className="form-group">
            <label>Dashboard Configuration</label>
            <div className="button-group">
              <button type="button" onClick={handleResetDashboard} className="danger-button">
                Reset to Default
              </button>
            </div>
          </div>
        </div>

        <div className="settings-section glass-card">
          <h2>Import &amp; Export</h2>
          <div className="form-group">
            <label>Settings Management</label>
            <div className="button-group">
              <button
                type="button"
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

        <div className="settings-section glass-card">
          <h2>User Preferences</h2>
          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={prefs.showNotifications}
                onChange={handlePrefChange('showNotifications')}
              />
              Show notifications
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.autoRefreshDashboard}
                onChange={handlePrefChange('autoRefreshDashboard')}
              />
              Auto-refresh dashboard
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.enableSoundNotifications}
                onChange={handlePrefChange('enableSoundNotifications')}
              />
              Enable sound notifications
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.rememberWindowPosition}
                onChange={handlePrefChange('rememberWindowPosition')}
              />
              Remember window position
            </label>
          </div>
        </div>

        <div className="settings-section glass-card">
          <h2>About</h2>
          <div className="about-content">
            <p><strong>Service Department Admin Dashboard</strong></p>
            <p>Version 1.0.0</p>
            <p>Desktop and web administration console for The Service Department OS.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
