/**
 * E2E Test: Customer Management Workflow
 * Tests the complete customer management flow
 */

const { test, expect } = require('@playwright/test');

test.describe('Customer Management Workflow', () => {
  let apiKey;
  let customerId;

  test.beforeAll(async ({ request }) => {
    // Note: In real implementation, you would:
    // 1. Create a test API key
    // 2. Store it for use in tests
    apiKey = process.env.TEST_API_KEY || 'test-api-key';
  });

  test.beforeEach(async ({ page }) => {
    // Navigate to app
    await page.goto('/');
    
    // Login with API key (adjust selector based on actual login UI)
    // await page.fill('[data-testid="api-key-input"]', apiKey);
    // await page.click('[data-testid="login-button"]');
    
    // Wait for navigation
    // await page.waitForURL('**/dashboard');
  });

  test('should create a new customer', async ({ page }) => {
    // Navigate to customers page
    await page.click('[data-testid="nav-customers"]');
    await page.waitForURL('**/customers');

    // Click create customer button
    await page.click('[data-testid="create-customer-button"]');

    // Fill customer form
    await page.fill('[data-testid="customer-name-input"]', 'E2E Test Customer');
    await page.fill('[data-testid="customer-phone-input"]', '555-1234');
    await page.fill('[data-testid="customer-email-input"]', 'e2e@test.com');
    await page.fill('[data-testid="customer-address-input"]', '123 Test St');
    await page.fill('[data-testid="customer-city-input"]', 'Test City');
    await page.fill('[data-testid="customer-state-input"]', 'CA');
    await page.fill('[data-testid="customer-postal-code-input"]', '12345');

    // Submit form
    await page.click('[data-testid="save-customer-button"]');

    // Verify customer appears in list
    await expect(page.locator('text=E2E Test Customer')).toBeVisible();

    // Get customer ID from URL or data attribute
    const customerCard = page.locator('[data-testid*="customer-card"]').first();
    customerId = await customerCard.getAttribute('data-customer-id');
  });

  test('should view customer details', async ({ page }) => {
    // Navigate to customers page
    await page.click('[data-testid="nav-customers"]');
    await page.waitForURL('**/customers');

    // Click on first customer
    await page.click('[data-testid*="customer-card"]').first();

    // Verify customer details are displayed
    await expect(page.locator('[data-testid="customer-name"]')).toBeVisible();
    await expect(page.locator('[data-testid="customer-phone"]')).toBeVisible();
    await expect(page.locator('[data-testid="customer-email"]')).toBeVisible();
  });

  test('should edit customer', async ({ page }) => {
    // Navigate to customers page
    await page.click('[data-testid="nav-customers"]');
    await page.waitForURL('**/customers');

    // Click on first customer
    await page.click('[data-testid*="customer-card"]').first();

    // Click edit button
    await page.click('[data-testid="edit-customer-button"]');

    // Update customer name
    await page.fill('[data-testid="customer-name-input"]', 'Updated E2E Customer');

    // Save changes
    await page.click('[data-testid="save-customer-button"]');

    // Verify update
    await expect(page.locator('text=Updated E2E Customer')).toBeVisible();
  });

  test('should search for customer', async ({ page }) => {
    // Navigate to customers page
    await page.click('[data-testid="nav-customers"]');
    await page.waitForURL('**/customers');

    // Search for customer
    await page.fill('[data-testid="customer-search-input"]', 'E2E Test');

    // Verify search results
    await expect(page.locator('text=E2E Test Customer')).toBeVisible();
  });

  test('should delete customer', async ({ page }) => {
    // Navigate to customers page
    await page.click('[data-testid="nav-customers"]');
    await page.waitForURL('**/customers');

    // Click on first customer
    await page.click('[data-testid*="customer-card"]').first();

    // Click delete button
    await page.click('[data-testid="delete-customer-button"]');

    // Confirm deletion
    await page.click('[data-testid="confirm-delete-button"]');

    // Verify customer is removed
    await expect(page.locator('text=E2E Test Customer')).not.toBeVisible();
  });

  test.afterEach(async ({ page, request }) => {
    // Cleanup: Delete test customer if it exists
    if (customerId) {
      try {
        await request.delete(`/api/v1/customers/${customerId}`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  });
});

