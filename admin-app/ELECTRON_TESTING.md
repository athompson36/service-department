# Electron Testing Guide

This document describes how to test Electron-specific functionality in the Admin App.

## Overview

The Admin App is built with Electron, which means it has:
- **Main Process**: Node.js process that manages windows and system integration
- **Renderer Process**: Chromium-based UI that runs React
- **IPC (Inter-Process Communication)**: Secure communication between processes

## Testing Electron Features

### IPC Communication

The app uses IPC for secure communication between main and renderer processes.

#### Main Process Handlers

```javascript
// In main.js
ipcMain.handle('get-api-base-url', () => {
  return process.env.API_BASE_URL || 'http://192.168.4.100:4000/api/v1';
});
```

#### Renderer Process Calls

```javascript
// In renderer (via preload.js)
const apiUrl = await window.electronAPI.getApiBaseUrl();
```

#### Testing IPC

```javascript
import { mockIpcMain, mockIpcRenderer } from '../utils/electronTestHelpers';

describe('IPC Communication', () => {
  it('handles get-api-base-url', async () => {
    const ipcMain = mockIpcMain();
    const handler = jest.fn(() => 'http://test-api:4000/api/v1');
    
    ipcMain.handle('get-api-base-url', handler);
    
    const result = await ipcMain.invoke('get-api-base-url');
    expect(result).toBe('http://test-api:4000/api/v1');
  });
});
```

### Window Management

#### Testing Window Creation

```javascript
import { mockBrowserWindow } from '../utils/electronTestHelpers';

describe('Window Management', () => {
  it('creates window with correct options', () => {
    const BrowserWindow = jest.fn(() => mockBrowserWindow());
    
    new BrowserWindow({
      width: 1400,
      height: 900,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });
    
    expect(BrowserWindow).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 1400,
        height: 900,
      })
    );
  });
});
```

### Context Bridge

The preload script uses `contextBridge` to securely expose APIs to the renderer.

#### Testing Context Bridge

```javascript
import { mockContextBridge } from '../utils/electronTestHelpers';

describe('Context Bridge', () => {
  it('exposes electronAPI', () => {
    const contextBridge = mockContextBridge();
    const electronAPI = {
      getApiBaseUrl: () => {},
    };
    
    contextBridge.exposeInMainWorld('electronAPI', electronAPI);
    
    expect(contextBridge.exposeInMainWorld).toHaveBeenCalledWith(
      'electronAPI',
      expect.any(Object)
    );
  });
});
```

## Test Utilities

### electronTestHelpers.js

Provides utilities for testing Electron functionality:

- `mockIpcMain()` - Mock IPC main process
- `mockIpcRenderer()` - Mock IPC renderer process
- `mockContextBridge()` - Mock context bridge
- `mockBrowserWindow()` - Mock browser window
- `mockApp()` - Mock Electron app
- `mockMenu()` - Mock application menu
- `setupElectronMocks()` - Setup all mocks at once
- `mockElectronAPI()` - Mock window.electronAPI

## Running Electron Tests

```bash
# Run all tests
npm test

# Run Electron-specific tests
npm test -- electron

# Run with coverage
npm run test:coverage
```

## Best Practices

1. **Mock Electron Modules**
   - Always mock Electron modules in tests
   - Use `jest.mock('electron')` at the top of test files

2. **Test IPC Handlers**
   - Test that handlers are registered correctly
   - Test handler logic independently
   - Test error handling

3. **Test Window Management**
   - Test window creation options
   - Test window lifecycle events
   - Test window configuration

4. **Test Context Bridge**
   - Test that APIs are exposed correctly
   - Test that methods are callable
   - Test error handling

5. **Isolate Tests**
   - Each test should be independent
   - Use `beforeEach` to reset mocks
   - Clean up after tests

## Example Test Files

- `src/__tests__/electron/ipc.test.js` - IPC communication tests
- `src/__tests__/electron/windowManagement.test.js` - Window management tests

## Troubleshooting

### Tests Fail with "Cannot find module 'electron'"

Mock Electron modules in your test setup:

```javascript
jest.mock('electron', () => ({
  ipcMain: mockIpcMain(),
  ipcRenderer: mockIpcRenderer(),
  contextBridge: mockContextBridge(),
  app: mockApp(),
  BrowserWindow: jest.fn(),
  Menu: mockMenu(),
}));
```

### IPC Calls Don't Work in Tests

Use the test helpers to mock IPC:

```javascript
import { mockIpcRenderer } from '../utils/electronTestHelpers';

const ipcRenderer = mockIpcRenderer();
ipcRenderer.setHandler('get-api-base-url', () => 'http://test-api:4000');
```

### Window Creation Fails

Mock BrowserWindow:

```javascript
import { mockBrowserWindow } from '../utils/electronTestHelpers';

jest.mock('electron', () => ({
  BrowserWindow: jest.fn(() => mockBrowserWindow()),
}));
```

## Resources

- [Electron Testing Best Practices](https://www.electronjs.org/docs/latest/tutorial/automated-testing)
- [Jest Documentation](https://jestjs.io/)
- [Electron IPC Documentation](https://www.electronjs.org/docs/latest/tutorial/ipc)

