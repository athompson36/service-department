/**
 * E2E Test: Customer Management Workflow (Mobile)
 * Tests the complete customer management flow on mobile
 */

describe('Customer Management Workflow', () => {
  beforeAll(async () => {
    await device.launchApp();
  });

  beforeEach(async () => {
    await device.reloadReactNative();
  });

  it('should view customers list', async () => {
    // Navigate to Customers tab
    await element(by.id('tab-customers')).tap();

    // Wait for customers to load
    await waitFor(element(by.id('customers-list')))
      .toBeVisible()
      .withTimeout(5000);
  });

  it('should create a new customer', async () => {
    // Navigate to Customers tab
    await element(by.id('tab-customers')).tap();

    // Tap create customer button
    await element(by.id('create-customer-button')).tap();

    // Fill customer form
    await element(by.id('customer-name-input')).typeText('E2E Test Customer');
    await element(by.id('customer-phone-input')).typeText('555-1234');
    await element(by.id('customer-email-input')).typeText('e2e@test.com');

    // Save customer
    await element(by.id('save-customer-button')).tap();

    // Verify customer created
    await expect(element(by.text('Customer created'))).toBeVisible();
  });

  it('should view customer details', async () => {
    // Navigate to Customers tab
    await element(by.id('tab-customers')).tap();

    // Tap on first customer
    await element(by.id('customer-item-0')).tap();

    // Verify customer details displayed
    await expect(element(by.id('customer-name'))).toBeVisible();
    await expect(element(by.id('customer-phone'))).toBeVisible();
    await expect(element(by.id('customer-email'))).toBeVisible();
  });

  it('should search for customer', async () => {
    // Navigate to Customers tab
    await element(by.id('tab-customers')).tap();

    // Enter search query
    await element(by.id('customer-search-input')).typeText('Test');

    // Verify search results
    await waitFor(element(by.id('customers-list')))
      .toBeVisible()
      .withTimeout(3000);
  });
});

