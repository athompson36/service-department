/**
 * Electron Main Process
 * Native macOS Admin Dashboard
 */

const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const logger = require('./main-logger');

const log = logger.withContext('MainProcess');
const isDev = process.argv.includes('--dev');
const isHeadlessOrCI = Boolean(process.env.CI || process.env.ELECTRON_HEADLESS);

if (app && app.commandLine) {
  app.commandLine.appendSwitch('js-flags', '--max-old-space-size=1024');
  app.commandLine.appendSwitch('max-tiles-for-interest-area', '2048');
  app.commandLine.appendSwitch('num-raster-threads', '8');
  app.commandLine.appendSwitch('enable-partial-raster', '');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  if (!isHeadlessOrCI) {
    app.commandLine.appendSwitch('enable-native-gpu-memory-buffers');
  }
  app.commandLine.appendSwitch('disable-background-timer-throttling');
}

let mainWindow;
const appRoot = path.join(__dirname, '..');

function createWindow() {
  const preloadPath = path.join(appRoot, 'src', 'preload.js');
  const indexPath = path.join(appRoot, 'public', 'index.html');

  if (!fs.existsSync(indexPath)) {
    log.error('Index file not found', {
      path: indexPath,
      cwd: process.cwd(),
      __dirname,
      appRoot,
    });
  }

  if (!fs.existsSync(preloadPath)) {
    log.warn('Preload file not found', { path: preloadPath });
  }

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#0f0f19',
    titleBarStyle: 'hiddenInset',
    frame: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: fs.existsSync(preloadPath) ? preloadPath : undefined,
      v8CacheOptions: 'code',
      backgroundThrottling: false,
      offscreen: false,
      webSecurity: true,
    },
  });

  if (mainWindow.webContents) {
    mainWindow.webContents.setBackgroundThrottling(false);

    // Security: block arbitrary popups and open external links safely
    if (typeof mainWindow.webContents.setWindowOpenHandler === 'function') {
      mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) {
          shell.openExternal(url).catch((err) => log.warn('Failed to open external URL', err));
        }
        return { action: 'deny' };
      });
    }

    // Security: block unexpected top-level navigation away from app origin
    mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
      const allowedDevOrigin = 'http://localhost:';
      const allowedLocalOrigin = 'http://127.0.0.1:';
      if (
        !navigationUrl.startsWith('file://') &&
        !navigationUrl.startsWith(allowedDevOrigin) &&
        !navigationUrl.startsWith(allowedLocalOrigin)
      ) {
        event.preventDefault();
        log.warn('Blocked unexpected navigation', { navigationUrl });
      }
    });
  }

  if (isDev) {
    const devUrl = process.env.ADMIN_DEV_URL || 'http://127.0.0.1:4173';
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools();
    log.debug('Loading app in development mode', { devUrl });
  } else {
    log.info('Loading index.html', { path: indexPath });
    mainWindow.loadFile(indexPath);
  }

  const template = [
    {
      label: 'Service Department Admin',
      submenu: [
        { role: 'about', label: 'About Service Department Admin' },
        { type: 'separator' },
        { role: 'services', label: 'Services' },
        { type: 'separator' },
        { role: 'hide', label: 'Hide Service Department Admin' },
        { role: 'hideOthers', label: 'Hide Others' },
        { role: 'unhide', label: 'Show All' },
        { type: 'separator' },
        { role: 'quit', label: 'Quit Service Department Admin' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo', label: 'Undo' },
        { role: 'redo', label: 'Redo' },
        { type: 'separator' },
        { role: 'cut', label: 'Cut' },
        { role: 'copy', label: 'Copy' },
        { role: 'paste', label: 'Paste' },
        { role: 'selectAll', label: 'Select All' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload', label: 'Reload' },
        { role: 'forceReload', label: 'Force Reload' },
        { role: 'toggleDevTools', label: 'Toggle Developer Tools' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Actual Size' },
        { role: 'zoomIn', label: 'Zoom In' },
        { role: 'zoomOut', label: 'Zoom Out' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Toggle Full Screen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize', label: 'Minimize' },
        { role: 'close', label: 'Close' },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

if (app && typeof app.whenReady === 'function') {
  app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

if (ipcMain && typeof ipcMain.handle === 'function') {
  ipcMain.handle('get-api-base-url', () => {
    return process.env.API_BASE_URL || 'http://localhost:4000/api/v1';
  });

  ipcMain.handle('encrypt-string', async (_event, text) => {
    if (typeof text !== 'string') {
      return '';
    }
    try {
      const { safeStorage } = require('electron');
      if (app.isReady() && safeStorage && safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(text);
        return `enc:${encrypted.toString('base64')}`;
      }
      return text;
    } catch (error) {
      log.error('Error encrypting string', error);
      return text;
    }
  });

  ipcMain.handle('decrypt-string', async (_event, storedValue) => {
    if (typeof storedValue !== 'string') {
      return '';
    }
    try {
      const { safeStorage } = require('electron');
      if (storedValue.startsWith('enc:') && app.isReady() && safeStorage && safeStorage.isEncryptionAvailable()) {
        const encrypted = Buffer.from(storedValue.slice(4), 'base64');
        return safeStorage.decryptString(encrypted);
      }
      return storedValue;
    } catch (error) {
      log.error('Error decrypting string', error);
      return storedValue;
    }
  });
}

module.exports = { createWindow };
