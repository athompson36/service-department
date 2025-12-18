/**
 * Main App Entry Point
 * Renders React app to DOM
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

import logger from './services/logger';

const log = logger.withContext('Index');

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(React.createElement(App));
} else {
  log.error('Root container not found!');
}

