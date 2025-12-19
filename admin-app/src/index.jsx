/**
 * Main App Entry Point
 * Renders React app to DOM
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

import logger from './services/logger';
import { initializeErrorTracking } from './services/errorTracking';

const log = logger.withContext('Index');

// Initialize error tracking (Sentry)
// Get DSN from environment variable or config
const sentryDsn = import.meta.env?.VITE_SENTRY_DSN || process.env.VITE_SENTRY_DSN || window.__SENTRY_DSN__;
if (sentryDsn) {
  initializeErrorTracking({
    dsn: sentryDsn,
    environment: import.meta.env?.MODE || process.env.NODE_ENV || 'development',
    release: import.meta.env?.VITE_APP_VERSION || process.env.VITE_APP_VERSION || '1.0.0',
  });
} else {
  log.warn('Sentry DSN not configured. Error tracking disabled.');
  log.info('To enable error tracking, set VITE_SENTRY_DSN environment variable');
}

// Capture unhandled errors
window.addEventListener('error', (event) => {
  if (sentryDsn) {
    try {
      const { captureException } = require('./services/errorTracking');
      captureException(event.error || new Error(event.message), {
        tags: {
          errorType: 'unhandled',
        },
      });
    } catch (e) {
      // Sentry not available, fallback to console
      log.error('Unhandled error:', event.error || event.message);
    }
  }
});

// Capture unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  if (sentryDsn) {
    try {
      const { captureException } = require('./services/errorTracking');
      captureException(event.reason, {
        tags: {
          errorType: 'unhandledRejection',
        },
      });
    } catch (e) {
      // Sentry not available, fallback to console
      log.error('Unhandled promise rejection:', event.reason);
    }
  }
});

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(React.createElement(App));
} else {
  log.error('Root container not found!');
}

