/**
 * E2E Test: Invoice Workflow
 * Tests the complete invoice generation and payment flow
 */

const { test, expect } = require('@playwright/test');

test.describe('Invoice Workflow', () => {
  let apiKey;
  let invoiceId;

  test.beforeAll(async ({ request }) => {
    apiKey = process.env.TEST_API_KEY || 'test-api-key';
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Login logic here
  });

  test('should generate invoice from job', async ({ page }) => {
    // Navigate to jobs page
    await page.click('[data-testid="nav-jobs"]');
    await page.waitForURL('**/jobs');

    // Click on a completed job
    await page.click('[data-testid*="job-card"]').first();

    // Click generate invoice button
    await page.click('[data-testid="generate-invoice-button"]');

    // Verify invoice creation
    await expect(page.locator('[data-testid="invoice-generated"]')).toBeVisible();

    // Get invoice ID
    const invoiceLink = page.locator('[data-testid="invoice-link"]').first();
    invoiceId = await invoiceLink.getAttribute('data-invoice-id');
  });

  test('should view invoice details', async ({ page }) => {
    // Navigate to invoices page
    await page.click('[data-testid="nav-invoices"]');
    await page.waitForURL('**/invoices');

    // Click on first invoice
    await page.click('[data-testid*="invoice-card"]').first();

    // Verify invoice details
    await expect(page.locator('[data-testid="invoice-number"]')).toBeVisible();
    await expect(page.locator('[data-testid="invoice-total"]')).toBeVisible();
    await expect(page.locator('[data-testid="invoice-status"]')).toBeVisible();
  });

  test('should send invoice to customer', async ({ page }) => {
    // Navigate to invoices page
    await page.click('[data-testid="nav-invoices"]');
    await page.waitForURL('**/invoices');

    // Click on first invoice
    await page.click('[data-testid*="invoice-card"]').first();

    // Click send invoice button
    await page.click('[data-testid="send-invoice-button"]');

    // Confirm send
    await page.click('[data-testid="confirm-send-button"]');

    // Verify invoice sent
    await expect(page.locator('text=Invoice sent')).toBeVisible();
  });

  test('should record payment', async ({ page }) => {
    // Navigate to invoices page
    await page.click('[data-testid="nav-invoices"]');
    await page.waitForURL('**/invoices');

    // Click on first unpaid invoice
    await page.click('[data-testid*="invoice-card"]').first();

    // Click mark paid button
    await page.click('[data-testid="mark-paid-button"]');

    // Enter payment amount
    await page.fill('[data-testid="payment-amount-input"]', '1000.00');

    // Submit payment
    await page.click('[data-testid="submit-payment-button"]');

    // Verify payment recorded
    await expect(page.locator('text=Paid')).toBeVisible();
  });

  test.afterEach(async ({ page, request }) => {
    // Cleanup test data
    if (invoiceId) {
      try {
        await request.patch(`/api/v1/invoices/${invoiceId}`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
          data: {
            status: 'draft',
          },
        });
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  });
});

