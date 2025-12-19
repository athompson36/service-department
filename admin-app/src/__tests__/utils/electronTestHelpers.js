/**
 * Electron Test Helpers
 * Utilities for testing Electron-specific functionality
 */

/**
 * Mock Electron IPC Main
 */
export function mockIpcMain() {
  const handlers = new Map();
  const listeners = new Map();

  return {
    handle: jest.fn((channel, handler) => {
      handlers.set(channel, handler);
    }),
    on: jest.fn((channel, listener) => {
      if (!listeners.has(channel)) {
        listeners.set(channel, []);
      }
      listeners.get(channel).push(listener);
    }),
    removeListener: jest.fn((channel, listener) => {
      if (listeners.has(channel)) {
        const channelListeners = listeners.get(channel);
        const index = channelListeners.indexOf(listener);
        if (index > -1) {
          channelListeners.splice(index, 1);
        }
      }
    }),
    invoke: async (channel, ...args) => {
      const handler = handlers.get(channel);
      if (handler) {
        return await handler(null, ...args);
      }
      throw new Error(`No handler for channel: ${channel}`);
    },
    emit: (channel, ...args) => {
      if (listeners.has(channel)) {
        listeners.get(channel).forEach((listener) => {
          listener(null, ...args);
        });
      }
    },
  };
}

/**
 * Mock Electron IPC Renderer
 */
export function mockIpcRenderer() {
  const handlers = new Map();
  const listeners = new Map();

  return {
    invoke: jest.fn(async (channel, ...args) => {
      const handler = handlers.get(channel);
      if (handler) {
        return await handler(...args);
      }
      throw new Error(`No handler for channel: ${channel}`);
    }),
    send: jest.fn((channel, ...args) => {
      // Simulate sending message
    }),
    on: jest.fn((channel, listener) => {
      if (!listeners.has(channel)) {
        listeners.set(channel, []);
      }
      listeners.get(channel).push(listener);
    }),
    removeListener: jest.fn((channel, listener) => {
      if (listeners.has(channel)) {
        const channelListeners = listeners.get(channel);
        const index = channelListeners.indexOf(listener);
        if (index > -1) {
          channelListeners.splice(index, 1);
        }
      }
    }),
    setHandler: (channel, handler) => {
      handlers.set(channel, handler);
    },
    emit: (channel, ...args) => {
      if (listeners.has(channel)) {
        listeners.get(channel).forEach((listener) => {
          listener(null, ...args);
        });
      }
    },
  };
}

/**
 * Mock Context Bridge
 */
export function mockContextBridge() {
  const exposedAPIs = {};

  return {
    exposeInMainWorld: jest.fn((apiKey, api) => {
      exposedAPIs[apiKey] = api;
    }),
    getExposedAPI: (apiKey) => exposedAPIs[apiKey],
  };
}

/**
 * Mock BrowserWindow
 */
export function mockBrowserWindow(options = {}) {
  return {
    loadURL: jest.fn(),
    loadFile: jest.fn(),
    webContents: {
      openDevTools: jest.fn(),
      setBackgroundThrottling: jest.fn(),
      setTileMemoryLimit: jest.fn(),
      send: jest.fn(),
    },
    on: jest.fn(),
    setMenu: jest.fn(),
    close: jest.fn(),
    minimize: jest.fn(),
    maximize: jest.fn(),
    isMinimized: jest.fn(() => false),
    isMaximized: jest.fn(() => false),
    isVisible: jest.fn(() => true),
    ...options,
  };
}

/**
 * Mock Electron App
 */
export function mockApp() {
  return {
    commandLine: {
      appendSwitch: jest.fn(),
    },
    on: jest.fn(),
    whenReady: jest.fn(() => Promise.resolve()),
    quit: jest.fn(),
    isReady: jest.fn(() => true),
    getPath: jest.fn((name) => `/mock/path/${name}`),
    getVersion: jest.fn(() => '1.0.0'),
  };
}

/**
 * Mock Electron Menu
 */
export function mockMenu() {
  return {
    buildFromTemplate: jest.fn((template) => ({
      items: template.map((item) => ({ ...item })),
    })),
    setApplicationMenu: jest.fn(),
  };
}

/**
 * Setup Electron mocks for tests
 */
export function setupElectronMocks() {
  const ipcMain = mockIpcMain();
  const ipcRenderer = mockIpcRenderer();
  const contextBridge = mockContextBridge();
  const app = mockApp();
  const BrowserWindow = jest.fn(() => mockBrowserWindow());
  const Menu = mockMenu();

  return {
    ipcMain,
    ipcRenderer,
    contextBridge,
    app,
    BrowserWindow,
    Menu,
  };
}

/**
 * Create mock window.electronAPI
 */
export function mockElectronAPI(ipcRenderer) {
  return {
    getApiBaseUrl: () => ipcRenderer.invoke('get-api-base-url'),
    encryptString: (text) => ipcRenderer.invoke('encrypt-string', text),
    decryptString: (encrypted) => ipcRenderer.invoke('decrypt-string', encrypted),
  };
}

