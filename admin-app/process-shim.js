// Process polyfill for browser/Electron renderer context
if (typeof process === 'undefined') {
  var process = {
    env: {
      NODE_ENV: typeof window !== 'undefined' && window.process?.env?.NODE_ENV || 'production',
      VITE_SENTRY_DSN: undefined,
      VITE_APP_VERSION: '1.0.0'
    }
  };
  if (typeof window !== 'undefined') {
    window.process = process;
  }
}

