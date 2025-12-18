/**
 * Electron Main Process
 * Native macOS Admin Dashboard
 */

const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const logger = require('./main-logger');

const log = logger.withContext('MainProcess');

// Increase memory limits BEFORE app initialization (1024MB = 1GB)
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=1024');
app.commandLine.appendSwitch('max-memory', '1024');

// Increase tile memory limit for rendering (2048MB = 2GB)
// Tile memory is used by Chromium's compositor for rendering tiles
// Note: Tile memory limits may be hardcoded in Chromium and not easily configurable
// We'll try multiple approaches to increase the effective limit
const tileMemoryMB = 2048; // Doubled to 2GB
const tileMemoryBytes = tileMemoryMB * 1024 * 1024; // Convert to bytes

// Try various flag formats - some Electron/Chromium versions use different names
// Format 1: Direct bytes
app.commandLine.appendSwitch('tile-memory-limit', tileMemoryBytes.toString());
// Format 2: MB value
app.commandLine.appendSwitch('max-tile-memory', tileMemoryMB.toString());
// Format 3: Alternative flag name
app.commandLine.appendSwitch('tile-memory-limit-mb', tileMemoryMB.toString());
// Format 4: Using js-flags (might work for some settings)
app.commandLine.appendSwitch('js-flags', `--max-old-space-size=1024 --tile-memory-limit=${tileMemoryBytes}`);

// Additional flags to help with tile rendering and reduce memory pressure
app.commandLine.appendSwitch('max-tiles-for-interest-area', '2048'); // Increased
app.commandLine.appendSwitch('num-raster-threads', '8'); // More threads for faster processing
app.commandLine.appendSwitch('enable-partial-raster', ''); // Enable partial rasterization

// Enable hardware acceleration for better rendering performance
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-native-gpu-memory-buffers');
app.commandLine.appendSwitch('enable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('enable-gpu-memory-buffer-video-frames');

// Disable features that consume tile memory unnecessarily
app.commandLine.appendSwitch('disable-software-rasterizer'); // Force GPU rendering
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

// Set via environment variable as fallback (some Chromium builds read this)
process.env.CHROMIUM_FLAGS = `--tile-memory-limit=${tileMemoryBytes} --max-tile-memory=${tileMemoryMB}`;
process.env.CHROME_FLAGS = `--tile-memory-limit=${tileMemoryBytes}`;

let mainWindow;

// Get the app root directory (where package.json is located)
const appRoot = path.join(__dirname, '..');

function createWindow() {
  // Resolve paths relative to app root
  const preloadPath = path.join(appRoot, 'src', 'preload.js');
  const indexPath = path.join(appRoot, 'public', 'index.html');
  
  // Verify files exist
  if (!fs.existsSync(indexPath)) {
    log.error('Index file not found', {
      path: indexPath,
      cwd: process.cwd(),
      __dirname: __dirname,
      appRoot: appRoot,
    });
  }
  
  if (!fs.existsSync(preloadPath)) {
    log.warn('Preload file not found', { path: preloadPath });
  }

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    backgroundColor: '#1a1a1a',
    titleBarStyle: 'hiddenInset',
    frame: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: fs.existsSync(preloadPath) ? preloadPath : undefined,
      // Increase memory limits for better performance
      v8CacheOptions: 'code',
      enableBlinkFeatures: 'CSSColorSchemeUARendering',
      // Additional memory settings for tile rendering
      backgroundThrottling: false,
      // Enable hardware acceleration
      hardwareAcceleration: true,
      // Disable throttling
      offscreen: false,
    },
  });
  
  // Set tile memory limit via webContents and additional optimizations
  if (mainWindow.webContents) {
    mainWindow.webContents.setBackgroundThrottling(false);
    
    // Try to set tile memory via webContents (if API exists)
    if (mainWindow.webContents.setTileMemoryLimit) {
      mainWindow.webContents.setTileMemoryLimit(1024 * 1024 * 1024); // 1GB in bytes
    }
  }

  // Load the app
  if (process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
    log.debug('Loading app in development mode');
  } else {
    log.info('Loading index.html', { path: indexPath });
    mainWindow.loadFile(indexPath);
  }

  // Create application menu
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
}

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

// IPC handlers for secure communication
ipcMain.handle('get-api-base-url', () => {
  // Return API base URL from settings
  return process.env.API_BASE_URL || 'http://192.168.4.100:4000/api/v1';
});

// Secure storage handlers using Electron's safeStorage
ipcMain.handle('encrypt-string', async (event, text) => {
  try {
    if (app.isReady() && require('electron').safeStorage.isEncryptionAvailable()) {
      const { safeStorage } = require('electron');
      const encrypted = safeStorage.encryptString(text);
      // Convert Buffer to base64 for storage
      return encrypted.toString('base64');
    }
    // Fallback: return text as-is if encryption not available
    return text;
  } catch (error) {
    log.error('Error encrypting string', error);
    return text; // Fallback to unencrypted
  }
});

ipcMain.handle('decrypt-string', async (event, encryptedBase64) => {
  try {
    if (app.isReady() && require('electron').safeStorage.isEncryptionAvailable()) {
      const { safeStorage } = require('electron');
      // Convert base64 back to Buffer
      const encrypted = Buffer.from(encryptedBase64, 'base64');
      return safeStorage.decryptString(encrypted);
    }
    // Fallback: return as-is if decryption not available
    return encryptedBase64;
  } catch (error) {
    log.error('Error decrypting string', error);
    return encryptedBase64; // Fallback
  }
});




