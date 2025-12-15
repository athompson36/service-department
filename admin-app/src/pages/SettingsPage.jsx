/**
 * Settings Page
 * Admin configuration and settings
 */

import React, { useState } from 'react';
import './SettingsPage.css';

function SettingsPage({ apiKey }) {
  const [apiBaseUrl, setApiBaseUrl] = useState('http://192.168.4.100:4000/api/v1');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    localStorage.setItem('admin_api_base_url', apiBaseUrl);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="settings-container">
        <div className="settings-section">
          <h2>API Configuration</h2>
          <div className="form-group">
            <label>API Base URL</label>
            <input
              type="text"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="http://192.168.4.100:4000/api/v1"
            />
            <button onClick={handleSave} className="save-button">
              {saved ? '✓ Saved' : 'Save'}
            </button>
          </div>
        </div>

        <div className="settings-section">
          <h2>About</h2>
          <p>Service Department Admin Dashboard v1.0.0</p>
          <p>Native macOS application for comprehensive system administration.</p>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;

