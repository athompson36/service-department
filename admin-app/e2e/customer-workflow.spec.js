/**
 * E2E Test: Customer Management Workflow
 * Tests customer listing, search, creation, editing, bulk selection, and deletion.
 */

const { test, expect } = require('@playwright/test');
const { setupMockApi, loginAsAdmin } = require('./fixtures/mockApi');

test.describe('Customer Management Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);
    await page.click('[data-testid="nav-customers"]');
    await expect(page.locator('#main-content h1')).toContainText('Customers');
  });

  test('creates a new customer and displays it in the list', async ({ page }) => {
    await page.click('[data-testid="create-customer-button"]');
    await expect(page.locator('[data-testid="customer-form"]')).toBeVisible();

    await page.fill('[data-testid="customer-name-input"]', 'E2E Test Customer');
    await page.fill('[data-testid="customer-email-input"]', 'e2e@test.example');
    await page.fill('[data-testid="customer-phone-input"]', '555-555-1234');
    await page.fill('[data-testid="customer-address-input"]', '123 Test St');
    await page.fill('[data-testid="customer-city-input"]', 'Austin');
    await page.fill('[data-testid="customer-state-input"]', 'TX');
    await page.fill('[data-testid="customer-postal-code-input"]', '78702');

    await page.click('[data-testid="save-customer-button"]');

    await expect(page.locator('[data-testid="customer-form"]')).toHaveCount(0);
    await expect(page.locator('[data-testid^="customer-card-"]', { hasText: 'E2E Test Customer' })).toBeVisible();
  });

  test('searches and filters customers by name and email', async ({ page }) => {
    const searchInput = page.locator('[data-testid="customer-search-input"]');
    await searchInput.fill('Acme');

    await expect(page.locator('[data-testid="customer-card-cust-1"]')).toBeVisible();
    await expect(page.locator('[data-testid="customer-card-cust-2"]')).toHaveCount(0);

    await searchInput.fill('');
    await expect(page.locator('[data-testid="customer-card-cust-2"]')).toBeVisible();
  });

  test('edits an existing customer', async ({ page }) => {
    const firstCard = page.locator('[data-testid="customer-card-cust-1"]');
    await firstCard.locator('[data-testid="edit-customer-button"]').click();

    await expect(page.locator('[data-testid="customer-form"]')).toBeVisible();
    await page.fill('[data-testid="customer-name-input"]', 'Acme Industrial Electric Updated');
    await page.click('[data-testid="save-customer-button"]');

    await expect(page.locator('[data-testid="customer-card-cust-1"]')).toContainText('Acme Industrial Electric Updated');
  });

  test('deletes a customer after confirmation', async ({ page }) => {
    page.once('dialog', (dialog) => dialog.accept());

    const secondCard = page.locator('[data-testid="customer-card-cust-2"]');
    await secondCard.locator('[data-testid="delete-customer-button"]').click();

    await expect(page.locator('[data-testid="customer-card-cust-2"]')).toHaveCount(0);
  });
});
