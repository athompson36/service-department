/**
 * E2E Test: All 23 Admin App Routes, Theme, Sidebar Filter, Shortcuts & Master AI Chat
 * Comprehensive smoke & refinement verification asserting zero uncaught page errors
 * and zero ErrorBoundary crashes across the entire application.
 */

const { test, expect } = require('@playwright/test');
const { setupMockApi, loginAsAdmin } = require('./fixtures/mockApi');

const ALL_ROUTES = [
  { testId: 'nav-dashboard', hash: '#/', heading: /Dashboard/i },
  { testId: 'nav-health', hash: '#/health', heading: /Health/i },
  { testId: 'nav-reports', hash: '#/reports', heading: /Reports/i },
  { testId: 'nav-jobs', hash: '#/jobs', heading: /Jobs/i },
  { testId: 'nav-customers', hash: '#/customers', heading: /Customers/i },
  { testId: 'nav-scheduling', hash: '#/scheduling', heading: /Schedul/i },
  { testId: 'nav-quotes', hash: '#/quotes', heading: /Quotes/i },
  { testId: 'nav-materials', hash: '#/materials', heading: /Materials/i },
  { testId: 'nav-emails', hash: '#/emails', heading: /Email/i },
  { testId: 'nav-invoices', hash: '#/invoices', heading: /Invoices/i },
  { testId: 'nav-payments', hash: '#/payments', heading: /Payments/i },
  { testId: 'nav-bookkeeping', hash: '#/bookkeeping', heading: /Bookkeeping/i },
  { testId: 'nav-tax', hash: '#/tax', heading: /Tax/i },
  { testId: 'nav-payroll', hash: '#/payroll', heading: /Payroll/i },
  { testId: 'nav-bank-accounts', hash: '#/employee-bank-accounts', heading: /Bank Accounts/i },
  { testId: 'nav-employees', hash: '#/employees', heading: /Employees/i },
  { testId: 'nav-time-cards', hash: '#/time-cards', heading: /Time Cards/i },
  { testId: 'nav-compliance', hash: '#/compliance', heading: /Compliance/i },
  { testId: 'nav-legal', hash: '#/legal', heading: /Legal/i },
  { testId: 'nav-ai-agents', hash: '#/ai-agents', heading: /AI Agents/i },
  { testId: 'nav-sync', hash: '#/sync', heading: /Sync/i },
  { testId: 'nav-system-utilities', hash: '#/system-utilities', heading: /System Utilities/i },
  { testId: 'nav-settings', hash: '#/settings', heading: /Settings/i },
];

test.describe('Full Application Smoke, Theme & Navigation Suite', () => {
  test('navigates all 23 routes with zero page errors and zero ErrorBoundary fallbacks', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupMockApi(page);
    await loginAsAdmin(page);

    for (const route of ALL_ROUTES) {
      const navLink = page.locator(`[data-testid="${route.testId}"]`);
      await expect(navLink).toBeVisible();
      await navLink.click();

      await expect(navLink).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.error-boundary')).toHaveCount(0);
      await expect(page.locator('#main-content h1').first()).toBeVisible();
      await expect(page.locator('#main-content h1').first()).toContainText(route.heading);
    }

    expect(pageErrors, `Unexpected uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('filters sidebar menu items cleanly', async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);

    const filterInput = page.locator('[data-testid="sidebar-filter"]');
    await filterInput.fill('Payroll');

    await expect(page.locator('[data-testid="nav-payroll"]')).toBeVisible();
    await expect(page.locator('[data-testid="nav-customers"]')).toHaveCount(0);

    await filterInput.fill('');
    await expect(page.locator('[data-testid="nav-customers"]')).toBeVisible();
  });

  test('switches between Dark and Light themes and persists preference', async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);

    // Quick toggle in sidebar
    await page.click('[data-testid="quick-theme-toggle"]');
    await expect(page.locator('html')).toHaveClass(/theme-light/);

    // Navigate to Settings and verify active theme + persistence across reload
    await page.click('[data-testid="nav-settings"]');
    await expect(page.locator('[data-testid="theme-option-light"]')).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/theme-light/);

    // Switch back to dark
    await page.click('[data-testid="theme-option-dark"]');
    await expect(page.locator('html')).toHaveClass(/theme-dark/);
  });

  test('supports keyboard shortcuts for navigation and help without breaking inputs', async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);

    // Navigate to Customers via 'g' then 'c'
    await page.locator('#main-content').click();
    await page.keyboard.press('g');
    await page.keyboard.press('c');
    await expect(page.locator('[data-testid="nav-customers"]')).toHaveAttribute('aria-current', 'page');

    // Show keyboard shortcuts help via '?'
    await page.keyboard.press('?');
    await expect(page.locator('[data-testid="notification-info"]')).toBeVisible();
    await expect(page.locator('[data-testid="notification-info"]')).toContainText('Keyboard Shortcuts');
  });

  test('opens Master AI Chat, sends a prompt, receives a response, and closes', async ({ page }) => {
    await setupMockApi(page);
    await loginAsAdmin(page);

    await page.click('[data-testid="master-ai-toggle"]');
    await expect(page.locator('[data-testid="master-ai-window"]')).toBeVisible();

    await page.fill('[data-testid="master-ai-input"]', 'Give me a quick system summary');
    await page.click('[data-testid="master-ai-send"]');

    await expect(page.locator('[data-testid="master-ai-messages"]')).toContainText('Give me a quick system summary');
    await expect(page.locator('[data-testid="master-ai-messages"]')).toContainText(/All systems are healthy/i);

    await page.click('[data-testid="master-ai-close"]');
    await expect(page.locator('[data-testid="master-ai-window"]')).toHaveCount(0);
  });
});
