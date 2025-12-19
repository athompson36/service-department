/**
 * E2E Test: Offline Functionality (Mobile)
 * Tests offline mode and sync functionality
 */

describe('Offline Functionality', () => {
  beforeAll(async () => {
    await device.launchApp();
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  it('should create job while offline', async () => {
    // Disable network
    await device.setNetworkCondition({ wifi: false, data: false });

    // Navigate to Jobs tab
    await element(by.id('tab-jobs')).tap();

    // Verify offline indicator
    await expect(element(by.id('offline-indicator'))).toBeVisible();

    // Create job
    await element(by.id('create-job-button')).tap();
    await element(by.id('job-address-input')).typeText('123 Offline St');
    await element(by.id('job-city-input')).typeText('Offline City');
    await element(by.id('job-state-input')).typeText('CA');
    await element(by.id('job-postal-code-input')).typeText('12345');
    await element(by.id('save-job-button')).tap();

    // Verify job queued for sync
    await expect(element(by.id('sync-queue-indicator'))).toBeVisible();

    // Re-enable network
    await device.setNetworkCondition({ wifi: true, data: true });

    // Wait for sync
    await waitFor(element(by.id('sync-complete')))
      .toBeVisible()
      .withTimeout(10000);
  });

  it('should sync when coming online', async () => {
    // Disable network
    await device.setNetworkCondition({ wifi: false, data: false });

    // Create some data while offline
    await element(by.id('tab-jobs')).tap();
    await element(by.id('create-job-button')).tap();
    // ... fill form
    await element(by.id('save-job-button')).tap();

    // Re-enable network
    await device.setNetworkCondition({ wifi: true, data: true });

    // Verify sync happens automatically
    await waitFor(element(by.id('sync-complete')))
      .toBeVisible()
      .withTimeout(10000);
  });

  it('should show cached data when offline', async () => {
    // First, load data while online
    await device.setNetworkCondition({ wifi: true, data: true });
    await element(by.id('tab-customers')).tap();
    await waitFor(element(by.id('customers-list')))
      .toBeVisible()
      .withTimeout(5000);

    // Go offline
    await device.setNetworkCondition({ wifi: false, data: false });

    // Reload app
    await device.reloadReactNative();

    // Verify cached data is shown
    await expect(element(by.id('customers-list'))).toBeVisible();
    await expect(element(by.id('offline-indicator'))).toBeVisible();
  });
});

