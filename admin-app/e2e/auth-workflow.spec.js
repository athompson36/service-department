/**
 * E2E Test: Authentication Workflow
 * Tests login, logout, and session persistence with username/password
 */

const { test, expect } = require('@playwright/test');

// Test credentials from environment or defaults
const TEST_EMAIL = process.env.TEST_EMAIL || 'test@servicedepartment.com';
const TEST_PASSWORD = process.env.TEST_PASSWORD || 'TestPassword123!';

test.describe('Authentication Workflow', () => {
  test('should login with email and password', async ({ page }) => {
    await page.goto('/');

    // Enter email
    await page.fill('[data-testid="email-input"]', TEST_EMAIL);

    // Enter password
    await page.fill('[data-testid="password-input"]', TEST_PASSWORD);

    // Click login button
    await page.click('[data-testid="login-button"]');

    // Verify navigation to dashboard
    await page.waitForURL('**/dashboard');
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.goto('/');

    // Enter invalid credentials
    await page.fill('[data-testid="email-input"]', 'invalid@example.com');
    await page.fill('[data-testid="password-input"]', 'wrong-password');

    // Click login button
    await page.click('[data-testid="login-button"]');

    // Verify error message
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('text=/Invalid.*credentials/i')).toBeVisible();
  });

  test('should logout', async ({ page }) => {
    // Login first
    await page.goto('/');
    await page.fill('[data-testid="email-input"]', TEST_EMAIL);
    await page.fill('[data-testid="password-input"]', TEST_PASSWORD);
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('**/dashboard');

    // Click logout
    await page.click('[data-testid="logout-button"]');

    // Verify navigation to login
    await page.waitForURL('/');
    await expect(page.locator('[data-testid="email-input"]')).toBeVisible();
  });

  test('should persist session on page reload', async ({ page, context }) => {
    // Login first
    await page.goto('/');
    await page.fill('[data-testid="email-input"]', TEST_EMAIL);
    await page.fill('[data-testid="password-input"]', TEST_PASSWORD);
    await page.click('[data-testid="login-button"]');
    await page.waitForURL('**/dashboard');

    // Reload page
    await page.reload();

    // Verify still logged in
    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });
});

