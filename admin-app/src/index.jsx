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
// Note: import.meta.env is not available in Electron IIFE bundles
let sentryDsn;
try {
  // Try to access import.meta if available (ESM only)
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    sentryDsn = import.meta.env.VITE_SENTRY_DSN;
  }
} catch (e) {
  // import.meta not available in IIFE format, use fallbacks
}
sentryDsn = sentryDsn || process.env.VITE_SENTRY_DSN || window.__SENTRY_DSN__ || window.__ENV__?.VITE_SENTRY_DSN;

if (sentryDsn) {
  let env, release;
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      env = import.meta.env.MODE;
      release = import.meta.env.VITE_APP_VERSION;
    }
  } catch (e) {
    // import.meta not available
  }
  env = env || process.env.NODE_ENV || window.__ENV__?.MODE || 'development';
  release = release || process.env.VITE_APP_VERSION || window.__ENV__?.VITE_APP_VERSION || '1.0.0';
  
  initializeErrorTracking({
    dsn: sentryDsn,
    environment: env,
    release: release,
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

