/**
 * Playwright Configuration for Admin App E2E Tests
 *
 * Runs full browser E2E tests against the built renderer via a lightweight
 * local preview server, plus optional Electron desktop smoke tests.
 */

const { defineConfig, devices } = require('@playwright/test');

const E2E_PORT = process.env.E2E_PORT || '4173';
const BASE_URL = process.env.BASE_URL || `http://127.0.0.1:${E2E_PORT}`;

module.exports = defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  timeout: 30 * 1000,
  expect: {
    timeout: 10 * 1000,
  },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /electron-app\.spec\.js/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'electron',
      testMatch: /electron-app\.spec\.js/,
      workers: 1,
    },
  ],
  webServer: {
    command: `PORT=${E2E_PORT} node scripts/serve-renderer.js`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 30 * 1000,
  },
});
