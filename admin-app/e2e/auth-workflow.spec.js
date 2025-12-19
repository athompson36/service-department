/**
 * E2E Test: Authentication Workflow
 * Tests login, logout, and session persistence
 */

const { test, expect } = require('@playwright/test');

test.describe('Authentication Workflow', () => {
  test('should login with API key', async ({ page }) => {
    await page.goto('/');

    // Enter API key
    await page.fill('[data-testid="api-key-input"]', process.env.TEST_API_KEY || 'test-api-key');

    // Click login button
    await page.click('[data-testid="login-button"]');

    // Verify navigation to dashboard
    await page.waitForURL('**/dashboard');
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });

  test('should show error for invalid API key', async ({ page }) => {
    await page.goto('/');

    // Enter invalid API key
    await page.fill('[data-testid="api-key-input"]', 'invalid-key');

    // Click login button
    await page.click('[data-testid="login-button"]');

    // Verify error message
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('text=Invalid API key')).toBeVisible();
  });

  test('should logout', async ({ page }) => {
    // Login first
    await page.goto('/');
    await page.fill('[data-testid="api-key-input"]', process.env.TEST_API_KEY || 'test-api-key');
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('**/dashboard');

    // Click logout
    await page.click('[data-testid="logout-button"]');

    // Verify navigation to login
    await page.waitForURL('/');
    await expect(page.locator('[data-testid="api-key-input"]')).toBeVisible();
  });

  test('should persist session on page reload', async ({ page, context }) => {
    // Login first
    await page.goto('/');
    await page.fill('[data-testid="api-key-input"]', process.env.TEST_API_KEY || 'test-api-key');
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('**/dashboard');

    // Reload page
    await page.reload();

    // Verify still logged in
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });
});

