/**
 * E2E Test: Invoice Lifecycle Workflow
 * Verifies invoice search, detail inspection, job-to-invoice generation,
 * approval, marking paid, and voiding via accessible React Modal (no window.prompt).
 */

const { test, expect } = require('@playwright/test');
const { setupMockApi, loginAsAdmin } = require('./fixtures/mockApi');

test.describe('Invoice Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);
    await page.click('[data-testid="nav-invoices"]');
    await expect(page.locator('#main-content h1')).toContainText('Invoices');
  });

  test('views invoice details modal and searches invoices', async ({ page }) => {
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('INV-2026-001');

    // View details
    await page.locator('tbody tr').first().locator('button[title="View"]').click();
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('INV-2026-001');
    await modal.locator('button[aria-label="Close"]').click();
    await expect(modal).toHaveCount(0);

    // Search filter
    const searchInput = page.locator('[data-testid="invoice-search-input"]');
    await searchInput.fill('NON-EXISTENT');
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await searchInput.fill('INV-2026-001');
    await expect(page.locator('tbody tr')).toHaveCount(1);
  });

  test('generates a new invoice from an eligible job', async ({ page }) => {
    await page.getByRole('button', { name: /\+ Generate Invoice/i }).click();
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('select').first().selectOption('job-1');
    await modal.getByRole('button', { name: /^Generate Invoice$/i }).click();

    await expect(modal).toHaveCount(0);
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('[data-testid="notification-success"]')).toContainText(/Invoice generated/i);
  });

  test('approves a draft invoice and marks it paid', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept());

    const row = page.locator('tbody tr').first();
    await row.locator('button[title="Approve & Send"]').click();
    await expect(row).toContainText(/sent/i);

    await row.locator('button[title="Mark as Paid"]').click();
    await expect(row).toContainText(/paid/i);
  });

  test('voids a sent invoice using the accessible Void Invoice modal', async ({ page }) => {
    page.once('dialog', (dialog) => dialog.accept());

    const row = page.locator('tbody tr').first();
    await row.locator('button[title="Approve & Send"]').click();
    await expect(row).toContainText(/sent/i);

    // Trigger void -> opens custom React Modal instead of Electron-broken window.prompt()
    await row.locator('button[title="Void"]').click();
    await expect(page.locator('[data-testid="void-invoice-form"]')).toBeVisible();

    await page.fill('[data-testid="void-reason-input"]', 'Duplicate billing entry');
    await page.click('[data-testid="confirm-void-button"]');

    await expect(page.locator('[data-testid="void-invoice-form"]')).toHaveCount(0);
    await expect(row).toContainText(/void/i);
  });
});
