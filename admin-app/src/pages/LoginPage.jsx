/**
 * Login Page
 * Accessible API-key authentication for the Service Department Admin Dashboard
 */

import React, { useState, useEffect } from 'react';
import configService from '../services/configService';
import './LoginPage.css';

function LoginPage({ onLogin }) {
  const [apiKey, setApiKey] = useState('');
  const [apiBaseUrl, setApiBaseUrl] = useState(() => configService.getApiBaseUrl());
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    configService.init().then(() => {
      if (mounted) {
        const resolved = configService.getApiBaseUrl();
        if (resolved) setApiBaseUrl(resolved);
      }
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedUrl = apiBaseUrl.trim().replace(/\/+$/, '');
    const trimmedKey = apiKey.trim();

    if (!trimmedUrl) {
      setError('API Base URL is required');
      return;
    }
    if (!trimmedKey) {
      setError('API Key is required');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${trimmedUrl}/users/me`, {
        headers: {
          Authorization: `Bearer ${trimmedKey}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const role = data?.data?.role || data?.role;
        if (role === 'admin') {
          await onLogin(trimmedKey, trimmedUrl);
        } else {
          setError('Admin access required');
        }
      } else if (response.status === 401 || response.status === 403) {
        setError('Invalid API key');
      } else {
        setError(`Authentication failed (HTTP ${response.status})`);
      }
    } catch (_err) {
      setError('Connection error. Please check your API base URL.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className="login-page" data-testid="login-page">
      <div className="login-container">
        <div className="login-header">
          <h1>Service Department</h1>
          <p>Admin Dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form" data-testid="login-form" noValidate>
          <div className="form-group">
            <label htmlFor="login-api-url">API Base URL</label>
            <input
              id="login-api-url"
              name="apiBaseUrl"
              type="url"
              data-testid="api-url-input"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="http://localhost:4000/api/v1"
              autoComplete="url"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-api-key">API Key</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                id="login-api-key"
                name="apiKey"
                type={showKey ? 'text' : 'password'}
                data-testid="api-key-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter your admin API key"
                autoComplete="current-password"
                style={{ flex: 1 }}
                required
              />
              <button
                type="button"
                className="glass-button glass-button-secondary"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                style={{ padding: '10px 12px', fontSize: '13px', whiteSpace: 'nowrap' }}
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && (
            <div className="error-message" role="alert" data-testid="error-message">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="login-button"
            data-testid="login-button"
          >
            {loading ? 'Connecting...' : 'Login'}
          </button>
        </form>
      </div>
    </main>
  );
}

export default LoginPage;
