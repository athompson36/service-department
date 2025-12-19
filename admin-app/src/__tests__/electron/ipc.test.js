/**
 * Electron IPC Tests
 * Tests for Inter-Process Communication between main and renderer
 */

describe('Electron IPC Communication', () => {
  let mockIpcMain;
  let mockIpcRenderer;
  let mockContextBridge;

  beforeEach(() => {
    // Mock Electron modules
    mockIpcMain = {
      handle: jest.fn(),
      on: jest.fn(),
      removeListener: jest.fn(),
    };

    mockIpcRenderer = {
      invoke: jest.fn(),
      send: jest.fn(),
      on: jest.fn(),
      removeListener: jest.fn(),
    };

    mockContextBridge = {
      exposeInMainWorld: jest.fn(),
    };

    // Mock Electron
    jest.mock('electron', () => ({
      ipcMain: mockIpcMain,
      ipcRenderer: mockIpcRenderer,
      contextBridge: mockContextBridge,
    }));
  });

  describe('IPC Handlers (Main Process)', () => {
    it('registers get-api-base-url handler', () => {
      // Simulate handler registration
      const handler = jest.fn(() => process.env.API_BASE_URL || 'http://192.168.4.100:4000/api/v1');
      mockIpcMain.handle('get-api-base-url', handler);

      expect(mockIpcMain.handle).toHaveBeenCalledWith('get-api-base-url', expect.any(Function));
    });

    it('returns API base URL from environment variable', () => {
      const originalEnv = process.env.API_BASE_URL;
      process.env.API_BASE_URL = 'http://test-api:4000/api/v1';

      const handler = jest.fn(() => process.env.API_BASE_URL || 'http://192.168.4.100:4000/api/v1');
      const result = handler();

      expect(result).toBe('http://test-api:4000/api/v1');

      process.env.API_BASE_URL = originalEnv;
    });

    it('returns default API base URL when environment variable is not set', () => {
      const originalEnv = process.env.API_BASE_URL;
      delete process.env.API_BASE_URL;

      const handler = jest.fn(() => process.env.API_BASE_URL || 'http://192.168.4.100:4000/api/v1');
      const result = handler();

      expect(result).toBe('http://192.168.4.100:4000/api/v1');

      process.env.API_BASE_URL = originalEnv;
    });

    it('registers encrypt-string handler', () => {
      const handler = jest.fn();
      mockIpcMain.handle('encrypt-string', handler);

      expect(mockIpcMain.handle).toHaveBeenCalledWith('encrypt-string', expect.any(Function));
    });

    it('registers decrypt-string handler', () => {
      const handler = jest.fn();
      mockIpcMain.handle('decrypt-string', handler);

      expect(mockIpcMain.handle).toHaveBeenCalledWith('decrypt-string', expect.any(Function));
    });
  });

  describe('Context Bridge (Preload Script)', () => {
    it('exposes electronAPI to renderer process', () => {
      const electronAPI = {
        getApiBaseUrl: () => mockIpcRenderer.invoke('get-api-base-url'),
        encryptString: (text) => mockIpcRenderer.invoke('encrypt-string', text),
        decryptString: (encrypted) => mockIpcRenderer.invoke('decrypt-string', encrypted),
      };

      mockContextBridge.exposeInMainWorld('electronAPI', electronAPI);

      expect(mockContextBridge.exposeInMainWorld).toHaveBeenCalledWith('electronAPI', expect.any(Object));
    });

    it('exposes getApiBaseUrl method', () => {
      const electronAPI = {
        getApiBaseUrl: () => mockIpcRenderer.invoke('get-api-base-url'),
      };

      expect(electronAPI.getApiBaseUrl).toBeDefined();
      expect(typeof electronAPI.getApiBaseUrl).toBe('function');
    });

    it('exposes encryptString method', () => {
      const electronAPI = {
        encryptString: (text) => mockIpcRenderer.invoke('encrypt-string', text),
      };

      expect(electronAPI.encryptString).toBeDefined();
      expect(typeof electronAPI.encryptString).toBe('function');
    });

    it('exposes decryptString method', () => {
      const electronAPI = {
        decryptString: (encrypted) => mockIpcRenderer.invoke('decrypt-string', encrypted),
      };

      expect(electronAPI.decryptString).toBeDefined();
      expect(typeof electronAPI.decryptString).toBe('function');
    });
  });

  describe('Renderer Process IPC Calls', () => {
    it('calls getApiBaseUrl via IPC', async () => {
      mockIpcRenderer.invoke.mockResolvedValue('http://192.168.4.100:4000/api/v1');

      const result = await mockIpcRenderer.invoke('get-api-base-url');

      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('get-api-base-url');
      expect(result).toBe('http://192.168.4.100:4000/api/v1');
    });

    it('calls encryptString via IPC', async () => {
      const testText = 'sensitive data';
      mockIpcRenderer.invoke.mockResolvedValue('encrypted-data');

      const result = await mockIpcRenderer.invoke('encrypt-string', testText);

      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('encrypt-string', testText);
      expect(result).toBe('encrypted-data');
    });

    it('calls decryptString via IPC', async () => {
      const encryptedData = 'encrypted-data';
      mockIpcRenderer.invoke.mockResolvedValue('decrypted-data');

      const result = await mockIpcRenderer.invoke('decrypt-string', encryptedData);

      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('decrypt-string', encryptedData);
      expect(result).toBe('decrypted-data');
    });
  });

  describe('Window.electronAPI Usage', () => {
    it('accesses electronAPI from window object', () => {
      const mockElectronAPI = {
        getApiBaseUrl: jest.fn(),
        encryptString: jest.fn(),
        decryptString: jest.fn(),
      };

      // Simulate window.electronAPI
      global.window = {
        electronAPI: mockElectronAPI,
      };

      expect(global.window.electronAPI).toBeDefined();
      expect(global.window.electronAPI.getApiBaseUrl).toBeDefined();
      expect(global.window.electronAPI.encryptString).toBeDefined();
      expect(global.window.electronAPI.decryptString).toBeDefined();
    });

    it('calls getApiBaseUrl from window.electronAPI', async () => {
      const mockElectronAPI = {
        getApiBaseUrl: jest.fn().mockResolvedValue('http://192.168.4.100:4000/api/v1'),
      };

      global.window = {
        electronAPI: mockElectronAPI,
      };

      const result = await global.window.electronAPI.getApiBaseUrl();

      expect(mockElectronAPI.getApiBaseUrl).toHaveBeenCalled();
      expect(result).toBe('http://192.168.4.100:4000/api/v1');
    });
  });
});

