/**
 * Main App Entry Point
 * Bundled JavaScript for Electron renderer
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';
import '../src/App.css';

const container = document.getElementById('root');
const root = createRoot(container);
root.render(React.createElement(App));









