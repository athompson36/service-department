/**
 * E2E Test: Authentication Workflow
 * Verifies API-key login, URL input typing (including '/'), role enforcement,
 * error handling, session persistence across reloads, and logout cleanup.
 */

const { test, expect } = require('@playwright/test');
const {
  TEST_API_KEY,
  TEST_STAFF_KEY,
  TEST_API_BASE_URL,
  setupMockApi,
} = require('./fixtures/mockApi');

test.describe('Authentication Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
  });

  test('allows typing URLs with slashes and toggling API key visibility', async ({ page }) => {
    await page.goto('/');

    const urlInput = page.locator('[data-testid="api-url-input"]');
    await urlInput.click();
    await urlInput.fill('');
    await urlInput.type('http://127.0.0.1:4000/api/v1');
    await expect(urlInput).toHaveValue('http://127.0.0.1:4000/api/v1');

    const keyInput = page.locator('[data-testid="api-key-input"]');
    await expect(keyInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show API key' }).click();
    await expect(keyInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide API key' }).click();
    await expect(keyInput).toHaveAttribute('type', 'password');
  });

  test('shows error for invalid API key', async ({ page }) => {
    await page.goto('/');

    await page.fill('[data-testid="api-url-input"]', TEST_API_BASE_URL);
    await page.fill('[data-testid="api-key-input"]', 'invalid-api-key');
    await page.click('[data-testid="login-button"]');

    const errorBanner = page.locator('[data-testid="error-message"]');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText(/Invalid API key/i);
  });

  test('rejects non-admin staff accounts', async ({ page }) => {
    await page.goto('/');

    await page.fill('[data-testid="api-url-input"]', TEST_API_BASE_URL);
    await page.fill('[data-testid="api-key-input"]', TEST_STAFF_KEY);
    await page.click('[data-testid="login-button"]');

    const errorBanner = page.locator('[data-testid="error-message"]');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText(/Admin access required/i);
  });

  test('logs in with valid admin API key and persists session on reload', async ({ page }) => {
    await page.goto('/');

    await page.fill('[data-testid="api-url-input"]', TEST_API_BASE_URL);
    await page.fill('[data-testid="api-key-input"]', TEST_API_KEY);
    await page.click('[data-testid="login-button"]');

    await expect(page.locator('[data-testid="admin-app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();

    // Reload and verify session persists
    await page.reload();
    await expect(page.locator('[data-testid="admin-app-shell"]')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });

  test('logs out cleanly and returns to login screen', async ({ page }) => {
    await page.goto('/');
    await page.fill('[data-testid="api-url-input"]', TEST_API_BASE_URL);
    await page.fill('[data-testid="api-key-input"]', TEST_API_KEY);
    await page.click('[data-testid="login-button"]');
    await expect(page.locator('[data-testid="admin-app-shell"]')).toBeVisible();

    await page.click('[data-testid="logout-button"]');
    await expect(page.locator('[data-testid="login-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="api-key-input"]')).toBeVisible();

    // Reloading after logout stays on login page
    await page.reload();
    await expect(page.locator('[data-testid="login-page"]')).toBeVisible();
  });
});
