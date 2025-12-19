/**
 * E2E Test: Job Management Workflow
 * Tests the complete job management flow
 */

const { test, expect } = require('@playwright/test');

test.describe('Job Management Workflow', () => {
  let apiKey;
  let customerId;
  let jobId;

  test.beforeAll(async ({ request }) => {
    apiKey = process.env.TEST_API_KEY || 'test-api-key';
    
    // Create a test customer
    // Note: In real implementation, use API to create test data
  });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Login logic here
  });

  test('should create a new job', async ({ page }) => {
    // Navigate to jobs page
    await page.click('[data-testid="nav-jobs"]');
    await page.waitForURL('**/jobs');

    // Click create job button
    await page.click('[data-testid="create-job-button"]');

    // Select customer (or create new)
    await page.click('[data-testid="customer-select"]');
    await page.click('[data-testid="customer-option"]').first();

    // Fill job details
    await page.fill('[data-testid="job-address-input"]', '456 Job St');
    await page.fill('[data-testid="job-city-input"]', 'Job City');
    await page.fill('[data-testid="job-state-input"]', 'CA');
    await page.fill('[data-testid="job-postal-code-input"]', '54321');
    await page.fill('[data-testid="job-notes-input"]', 'E2E test job');

    // Save job
    await page.click('[data-testid="save-job-button"]');

    // Verify job appears in list
    await expect(page.locator('[data-testid*="job-card"]')).toBeVisible();

    // Get job ID
    const jobCard = page.locator('[data-testid*="job-card"]').first();
    jobId = await jobCard.getAttribute('data-job-id');
  });

  test('should update job status', async ({ page }) => {
    // Navigate to jobs page
    await page.click('[data-testid="nav-jobs"]');
    await page.waitForURL('**/jobs');

    // Click on first job
    await page.click('[data-testid*="job-card"]').first();

    // Update status
    await page.selectOption('[data-testid="job-status-select"]', 'scheduled');

    // Verify status update
    await expect(page.locator('text=Scheduled')).toBeVisible();
  });

  test('should schedule a job', async ({ page }) => {
    // Navigate to jobs page
    await page.click('[data-testid="nav-jobs"]');
    await page.waitForURL('**/jobs');

    // Click on first job
    await page.click('[data-testid*="job-card"]').first();

    // Click schedule button
    await page.click('[data-testid="schedule-job-button"]');

    // Select date/time
    await page.fill('[data-testid="schedule-date-input"]', '2024-12-20');
    await page.fill('[data-testid="schedule-time-input"]', '10:00');

    // Save schedule
    await page.click('[data-testid="save-schedule-button"]');

    // Verify schedule
    await expect(page.locator('[data-testid="job-scheduled-date"]')).toBeVisible();
  });

  test('should generate quote from job', async ({ page }) => {
    // Navigate to jobs page
    await page.click('[data-testid="nav-jobs"]');
    await page.waitForURL('**/jobs');

    // Click on first job
    await page.click('[data-testid*="job-card"]').first();

    // Click generate quote button
    await page.click('[data-testid="generate-quote-button"]');

    // Verify quote creation
    await expect(page.locator('[data-testid="quote-generated"]')).toBeVisible();
  });

  test.afterEach(async ({ page, request }) => {
    // Cleanup test data
    if (jobId) {
      try {
        await request.delete(`/api/v1/jobs/${jobId}`, {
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

