/**
 * E2E Test: Job Management Workflow
 * Verifies listing, search, job creation, labor-rate editing, scheduling, and deletion.
 */

const { test, expect } = require('@playwright/test');
const { setupMockApi, loginAsAdmin } = require('./fixtures/mockApi');

test.describe('Job Management Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);
    await page.click('[data-testid="nav-jobs"]');
    await expect(page.locator('#main-content h1')).toContainText('Jobs');
  });

  test('lists existing jobs and filters cleanly via AdvancedSearch', async ({ page }) => {
    await expect(page.locator('tbody tr')).toHaveCount(2);

    const searchInput = page.locator('[data-testid="job-search-input"]');
    await searchInput.fill('JOB-2026-001');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('Acme Industrial Electric');

    await searchInput.fill('');
    await expect(page.locator('tbody tr')).toHaveCount(2);
  });

  test('creates a new job with site address and labor rate', async ({ page }) => {
    await page.click('[data-testid="create-job-button"]');
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('select[name="customerId"]').selectOption('cust-1');
    await modal.locator('input[name="jobSiteAddressLine1"]').fill('789 Service Blvd');
    await modal.locator('input[name="city"]').fill('Austin');
    await modal.locator('input[name="state"]').fill('TX');
    await modal.locator('input[name="postalCode"]').fill('78704');
    await modal.locator('input[name="laborRate"]').fill('135.00');
    await modal.locator('textarea[name="notes"]').fill('E2E switchgear inspection');

    await modal.locator('button[type="submit"]').click();

    await expect(modal).toHaveCount(0);
    await expect(page.locator('tbody tr')).toHaveCount(3);
  });

  test('edits an existing job labor rate and closes modal with Escape', async ({ page }) => {
    const firstRow = page.locator('tbody tr').first();
    await firstRow.locator('button[title="Edit"]').click();

    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('input[name="laborRate"]').fill('145.00');
    await modal.locator('button[type="submit"]').click();

    await expect(modal).toHaveCount(0);
    await expect(page.locator('[data-testid="notification-success"]')).toContainText(/Job updated/i);

    // Open again and verify Escape closes the accessible dialog
    await firstRow.locator('button[title="Edit"]').click();
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });

  test('schedules a job through the schedule modal', async ({ page }) => {
    const firstRow = page.locator('tbody tr').first();
    await firstRow.locator('button[title="Schedule"]').click();

    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('input[name="scheduledFor"]').fill('2026-12-28T09:00');
    await modal.locator('button[type="submit"]').click();

    await expect(modal).toHaveCount(0);
    await expect(page.locator('[data-testid="notification-success"]')).toContainText(/scheduled/i);
  });

  test('deletes a job after confirmation', async ({ page }) => {
    page.once('dialog', (dialog) => dialog.accept());

    await expect(page.locator('tbody tr')).toHaveCount(2);
    await page.locator('tbody tr').last().locator('button[title="Delete"]').click();
    await expect(page.locator('tbody tr')).toHaveCount(1);
  });
});
