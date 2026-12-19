/**
 * E2E Test: Real Electron Desktop Application Smoke Suite
 * Launches the actual Electron binary via Playwright `_electron.launch`, verifies
 * BrowserWindow security settings, preload `window.electronAPI` bridge, `file://`
 * loading with HashRouter, route reload stability, and zero uncaught errors.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect, _electron: electron } = require('@playwright/test');
const { TEST_API_KEY, TEST_API_BASE_URL, setupMockApi } = require('./fixtures/mockApi');

test.describe('Electron Desktop App E2E', () => {
  test('launches BrowserWindow, exposes secure preload bridge, authenticates, and reloads over file://', async () => {
    const appDir = path.resolve(__dirname, '..');
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-admin-e2e-'));

    const electronApp = await electron.launch({
      args: [appDir, `--user-data-dir=${userDataDir}`, '--no-sandbox'],
      env: {
        ...process.env,
        ELECTRON_HEADLESS: '1',
        API_BASE_URL: TEST_API_BASE_URL,
      },
      timeout: 30000,
    });

    try {
      const window = await electronApp.firstWindow();
      const pageErrors = [];
      window.on('pageerror', (err) => pageErrors.push(err.message));

      // Verify window loads local file:// index.html and DevTools is NOT open in production
      await window.waitForLoadState('domcontentloaded');
      expect(window.url()).toContain('public/index.html');

      const devToolsOpened = await electronApp.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        return win ? win.webContents.isDevToolsOpened() : true;
      });
      expect(devToolsOpened).toBe(false);

      // Verify preload bridge (window.electronAPI) works and encrypt/decrypt round-trips
      const bridgeResult = await window.evaluate(async () => {
        const hasBridge = Boolean(window.electronAPI);
        const baseUrl = hasBridge ? await window.electronAPI.getApiBaseUrl() : null;
        const encrypted = hasBridge ? await window.electronAPI.encryptString('secret-test-token') : null;
        const decrypted = hasBridge && encrypted ? await window.electronAPI.decryptString(encrypted) : null;
        return { hasBridge, baseUrl, decrypted };
      });
      expect(bridgeResult.hasBridge).toBe(true);
      expect(bridgeResult.baseUrl).toBe(TEST_API_BASE_URL);
      expect(bridgeResult.decrypted).toBe('secret-test-token');

      // Attach stateful mock API and authenticate inside Electron
      await setupMockApi(window);
      await expect(window.locator('[data-testid="login-page"]')).toBeVisible();

      await window.fill('[data-testid="api-url-input"]', TEST_API_BASE_URL);
      await window.fill('[data-testid="api-key-input"]', TEST_API_KEY);
      await window.click('[data-testid="login-button"]');

      await expect(window.locator('[data-testid="admin-app-shell"]')).toBeVisible();
      await expect(window.locator('[data-testid="dashboard"]')).toBeVisible();

      // Navigate to Customers and reload over file:// to confirm HashRouter survives reload
      await window.click('[data-testid="nav-customers"]');
      await expect(window.locator('#main-content h1')).toContainText('Customers');

      await window.reload();
      await expect(window.locator('[data-testid="admin-app-shell"]')).toBeVisible();
      await expect(window.locator('#main-content h1')).toContainText('Customers');

      expect(pageErrors).toEqual([]);
    } finally {
      await electronApp.close();
      fs.rmSync(userDataDir, { recursive: true, force: true });
    }
  });
});
