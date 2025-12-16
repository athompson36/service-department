/**
 * Electron Main Process
 * Native macOS Admin Dashboard
 */

const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Increase memory limits BEFORE app initialization (512MB)
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512');
app.commandLine.appendSwitch('max-memory', '512');

let mainWindow;

// Get the app root directory (where package.json is located)
const appRoot = path.join(__dirname, '..');

function createWindow() {
  // Resolve paths relative to app root
  const preloadPath = path.join(appRoot, 'src', 'preload.js');
  const indexPath = path.join(appRoot, 'public', 'index.html');
  
  // Verify files exist
  if (!fs.existsSync(indexPath)) {
    console.error(`❌ Index file not found at: ${indexPath}`);
    console.error(`   Current working directory: ${process.cwd()}`);
    console.error(`   __dirname: ${__dirname}`);
    console.error(`   appRoot: ${appRoot}`);
  }
  
  if (!fs.existsSync(preloadPath)) {
    console.warn(`⚠️  Preload file not found at: ${preloadPath}`);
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
    },
  });

  // Load the app
  if (process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    console.log(`Loading index.html from: ${indexPath}`);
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




