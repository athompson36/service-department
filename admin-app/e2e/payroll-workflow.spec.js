/**
 * E2E Test: Payroll, Employee History & Direct Deposit Bank Accounts Workflow
 * Verifies payroll run creation, preview calculation, details modal, approval,
 * payment processing, employee payroll history modal, and employee bank accounts CRUD.
 */

const { test, expect } = require('@playwright/test');
const { setupMockApi, loginAsAdmin } = require('./fixtures/mockApi');

test.describe('Payroll & Direct Deposit Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);
  });

  test('creates, previews, views, approves, and processes a payroll run', async ({ page }) => {
    await page.click('[data-testid="nav-payroll"]');
    await expect(page.locator('#main-content h1')).toContainText('Payroll Management');
    await expect(page.locator('tbody tr')).toHaveCount(1);

    // Open create modal
    await page.click('[data-testid="create-payroll-run-button"]');
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('input[name="periodStart"]').fill('2026-12-15');
    await modal.locator('input[name="periodEnd"]').fill('2026-12-28');
    await modal.locator('input[name="payDate"]').fill('2027-01-01');

    // Preview calculation
    await page.click('[data-testid="preview-payroll-button"]');
    await expect(modal.locator('.preview-data')).toBeVisible();
    await expect(modal.locator('.preview-data')).toContainText('7200.00');

    // Save payroll run
    await page.click('[data-testid="save-payroll-run-button"]');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('tbody tr')).toHaveCount(2);

    // View details of first payroll run
    await page.locator('tbody tr').first().getByRole('button', { name: 'View' }).click();
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toContainText('Run Information');
    await page.locator('[role="dialog"] button[aria-label="Close"]').click();

    // Approve then process the calculated run
    page.on('dialog', (dialog) => dialog.accept());
    const firstRow = page.locator('tbody tr').first();
    await firstRow.getByRole('button', { name: 'Approve' }).click();
    await expect(firstRow).toContainText('Approved');

    await firstRow.getByRole('button', { name: 'Process' }).click();
    await expect(firstRow).toContainText('Paid');
  });

  test('opens employee payroll history modal cleanly without crashing', async ({ page }) => {
    await page.click('[data-testid="nav-employees"]');
    await expect(page.locator('#main-content h1')).toContainText('Employees');

    const payrollBtn = page.locator('button[title*="Payroll" i]').first();
    await expect(payrollBtn).toBeVisible();
    await payrollBtn.click();

    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Payroll History');
    await expect(modal.locator('table')).toContainText('PR-2026-001');
  });

  test('manages employee direct-deposit bank accounts (create & edit)', async ({ page }) => {
    await page.click('[data-testid="nav-bank-accounts"]');
    await expect(page.locator('#main-content h1')).toContainText('Employee Bank Accounts');
    await expect(page.locator('tbody tr')).toHaveCount(1);

    // Add a new bank account
    await page.click('[data-testid="add-bank-account-button"]');
    const modal = page.locator('[role="dialog"]');
    await expect(modal).toBeVisible();

    await modal.locator('select[name="userId"]').selectOption('emp-2');
    await modal.locator('select[name="accountType"]').selectOption('savings');
    await modal.locator('input[name="routingNumber"]').fill('123456789');
    await modal.locator('input[name="accountNumber"]').fill('9876543210');
    await modal.locator('input[name="accountName"]').fill('Alex Morgan');
    await modal.locator('input[name="bankName"]').fill('Frost Bank');

    await page.click('[data-testid="save-bank-account-button"]');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody')).toContainText('Frost Bank');

    // Edit existing account
    await page.locator('tbody tr').first().getByRole('button', { name: 'Edit' }).click();
    await expect(modal).toBeVisible();
    await modal.locator('input[name="bankName"]').fill('Updated Bank');
    await page.click('[data-testid="save-bank-account-button"]');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('tbody')).toContainText('Updated Bank');
  });

  test('loads Bookkeeping and Tax pages cleanly with payroll summaries', async ({ page }) => {
    await page.click('[data-testid="nav-bookkeeping"]');
    await expect(page.locator('#main-content h1')).toContainText(/Bookkeeping/i);
    await expect(page.locator('.error-boundary')).toHaveCount(0);

    await page.click('[data-testid="nav-tax"]');
    await expect(page.locator('#main-content h1')).toContainText(/Tax/i);
    await expect(page.locator('.error-boundary')).toHaveCount(0);
  });
});
