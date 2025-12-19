/**
 * E2E Test: Job Management Workflow (Mobile)
 * Tests the complete job management flow on mobile
 */

describe('Job Management Workflow', () => {
  beforeAll(async () => {
    await device.launchApp();
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  it('should view jobs list', async () => {
    // Navigate to Jobs tab
    await element(by.id('tab-jobs')).tap();

    // Wait for jobs to load
    await waitFor(element(by.id('jobs-list')))
      .toBeVisible()
      .withTimeout(5000);
  });

  it('should create a new job', async () => {
    // Navigate to Jobs tab
    await element(by.id('tab-jobs')).tap();

    // Tap create job button
    await element(by.id('create-job-button')).tap();

    // Fill job form
    await element(by.id('job-address-input')).typeText('123 Test St');
    await element(by.id('job-city-input')).typeText('Test City');
    await element(by.id('job-state-input')).typeText('CA');
    await element(by.id('job-postal-code-input')).typeText('12345');

    // Select customer
    await element(by.id('customer-select')).tap();
    await element(by.id('customer-option-0')).tap();

    // Save job
    await element(by.id('save-job-button')).tap();

    // Verify job created
    await expect(element(by.text('Job created'))).toBeVisible();
  });

  it('should update job status', async () => {
    // Navigate to Jobs tab
    await element(by.id('tab-jobs')).tap();

    // Tap on first job
    await element(by.id('job-item-0')).tap();

    // Update status
    await element(by.id('status-select')).tap();
    await element(by.id('status-option-scheduled')).tap();

    // Verify status updated
    await expect(element(by.text('Scheduled'))).toBeVisible();
  });

  it('should add materials to job', async () => {
    // Navigate to Jobs tab
    await element(by.id('tab-jobs')).tap();

    // Tap on first job
    await element(by.id('job-item-0')).tap();

    // Navigate to materials
    await element(by.id('materials-tab')).tap();

    // Add material
    await element(by.id('add-material-button')).tap();
    await element(by.id('material-search-input')).typeText('test part');
    await element(by.id('material-result-0')).tap();
    await element(by.id('quantity-input')).typeText('5');
    await element(by.id('save-material-button')).tap();

    // Verify material added
    await expect(element(by.id('material-item-0'))).toBeVisible();
  });
});

