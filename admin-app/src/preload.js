/**
 * Preload Script
 * Secure bridge between renderer and main process
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getApiBaseUrl: () => ipcRenderer.invoke('get-api-base-url'),
  encryptString: (text) => ipcRenderer.invoke('encrypt-string', text),
  decryptString: (encrypted) => ipcRenderer.invoke('decrypt-string', encrypted),
});





