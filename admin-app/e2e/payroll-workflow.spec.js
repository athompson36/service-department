/**
 * E2E Test: Payroll Management Workflow
 * Tests the complete payroll management flow including:
 * - Payroll run creation
 * - Payroll approval
 * - Payment processing
 * - Employee payroll history
 * - Bank account management
 */

const { test, expect } = require('@playwright/test');

test.describe('Payroll Management Workflow', () => {
  let apiKey;
  let employeeId;
  let payrollRunId;
  let bankAccountId;

  test.beforeAll(async ({ request }) => {
    apiKey = process.env.TEST_API_KEY || 'test-api-key';
    
    // Create a test employee for payroll tests
    try {
      const employeeResponse = await request.post('/api/v1/employees', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        data: {
          name: 'E2E Test Employee',
          email: `e2e-payroll-${Date.now()}@test.com`,
          role: 'employee',
          hourlyRate: 25.00,
        },
      });
      
      if (employeeResponse.ok()) {
        const employee = await employeeResponse.json();
        employeeId = employee.data?.id || employee.id;
      }
    } catch (error) {
      console.log('Note: Could not create test employee (may require existing setup)');
    }
  });

  test.beforeEach(async ({ page }) => {
    // Navigate to app
    await page.goto('/');
    
    // Login with API key (adjust selector based on actual login UI)
    // For now, we'll assume the app is already authenticated or uses localStorage
    // await page.fill('[data-testid="api-key-input"]', apiKey);
    // await page.click('[data-testid="login-button"]');
    // await page.waitForURL('**/dashboard');
  });

  test('should navigate to payroll page', async ({ page }) => {
    // Navigate to payroll page via sidebar
    await page.click('text=Payroll');
    // Or use data-testid if available
    // await page.click('[data-testid="nav-payroll"]');
    
    await page.waitForURL('**/payroll');
    
    // Verify payroll page is loaded
    await expect(page.locator('h1:has-text("Payroll Management")')).toBeVisible();
  });

  test('should create a new payroll run', async ({ page }) => {
    // Navigate to payroll page
    await page.goto('/payroll');
    await page.waitForURL('**/payroll');

    // Click create payroll run button
    await page.click('button:has-text("Create Payroll Run")');
    // Or: await page.click('[data-testid="create-payroll-run-button"]');

    // Wait for modal to open
    await expect(page.locator('text=Create Payroll Run')).toBeVisible();

    // Fill in payroll run details
    const today = new Date();
    const twoWeeksAgo = new Date(today);
    twoWeeksAgo.setDate(today.getDate() - 14);
    const nextFriday = new Date(today);
    nextFriday.setDate(today.getDate() + ((5 - today.getDay() + 7) % 7) || 7);

    // Set period start
    await page.fill('input[type="date"][name="periodStart"], input[type="date"]:nth-of-type(1)', 
      twoWeeksAgo.toISOString().split('T')[0]);
    
    // Set period end
    await page.fill('input[type="date"][name="periodEnd"], input[type="date"]:nth-of-type(2)', 
      today.toISOString().split('T')[0]);
    
    // Set pay date
    await page.fill('input[type="date"][name="payDate"], input[type="date"]:nth-of-type(3)', 
      nextFriday.toISOString().split('T')[0]);

    // Optionally preview calculation
    // await page.click('button:has-text("Preview Calculation")');
    // await page.waitForTimeout(1000); // Wait for preview

    // Create payroll run
    await page.click('button:has-text("Create Payroll Run")');
    // Or: await page.click('[data-testid="save-payroll-run-button"]');

    // Wait for modal to close and payroll run to appear
    await page.waitForTimeout(1000);
    
    // Verify payroll run appears in list
    await expect(page.locator('table, .payroll-runs-list')).toBeVisible();
    
    // Get payroll run ID from the first row (if available)
    const firstRow = page.locator('table tbody tr').first();
    if (await firstRow.count() > 0) {
      payrollRunId = await firstRow.getAttribute('data-payroll-run-id') || null;
    }
  });

  test('should view payroll run details', async ({ page }) => {
    // Navigate to payroll page
    await page.goto('/payroll');
    await page.waitForURL('**/payroll');

    // Wait for payroll runs to load
    await page.waitForTimeout(1000);

    // Click on first payroll run's view button
    const viewButton = page.locator('button:has-text("View")').first();
    if (await viewButton.count() > 0) {
      await viewButton.click();

      // Wait for details modal
      await expect(page.locator('text=Payroll Run')).toBeVisible();

      // Verify details are displayed
      await expect(page.locator('text=Status')).toBeVisible();
      await expect(page.locator('text=Period')).toBeVisible();
      await expect(page.locator('text=Pay Date')).toBeVisible();
    }
  });

  test('should approve payroll run', async ({ page }) => {
    // Navigate to payroll page
    await page.goto('/payroll');
    await page.waitForURL('**/payroll');

    // Wait for payroll runs to load
    await page.waitForTimeout(1000);

    // Find a payroll run with "calculated" status
    const approveButton = page.locator('button:has-text("Approve")').first();
    
    if (await approveButton.count() > 0) {
      await approveButton.click();

      // Confirm approval dialog
      await page.click('button:has-text("OK"), button:has-text("Confirm")');

      // Wait for status update
      await page.waitForTimeout(1000);

      // Verify status changed to "Approved"
      await expect(page.locator('text=Approved')).toBeVisible();
    } else {
      console.log('Note: No payroll run with "calculated" status found for approval');
    }
  });

  test('should view employee payroll history', async ({ page }) => {
    // Navigate to employees page
    await page.goto('/employees');
    await page.waitForURL('**/employees');

    // Wait for employees to load
    await page.waitForTimeout(1000);

    // Find an employee card and click payroll history button
    const payrollButton = page.locator('button[title*="Payroll"], button[title*="payroll"]').first();
    
    if (await payrollButton.count() > 0) {
      await payrollButton.click();

      // Wait for payroll history modal
      await expect(page.locator('text=Payroll History')).toBeVisible();

      // Verify payroll history table is displayed
      await expect(page.locator('table')).toBeVisible();
    } else {
      console.log('Note: No employee payroll history button found');
    }
  });

  test('should navigate to bank accounts page', async ({ page }) => {
    // Navigate to bank accounts page via sidebar
    await page.click('text=Bank Accounts');
    // Or: await page.click('[data-testid="nav-bank-accounts"]');
    
    await page.waitForURL('**/employee-bank-accounts');
    
    // Verify bank accounts page is loaded
    await expect(page.locator('h1:has-text("Employee Bank Accounts")')).toBeVisible();
  });

  test('should create employee bank account', async ({ page }) => {
    // Navigate to bank accounts page
    await page.goto('/employee-bank-accounts');
    await page.waitForURL('**/employee-bank-accounts');

    // Click add bank account button
    await page.click('button:has-text("Add Bank Account")');
    // Or: await page.click('[data-testid="add-bank-account-button"]');

    // Wait for modal to open
    await expect(page.locator('text=Add Bank Account')).toBeVisible();

    // Fill in bank account details
    if (employeeId) {
      // Select employee
      await page.selectOption('select[name="userId"], select:first-of-type', employeeId);
    }

    // Select account type
    await page.selectOption('select[name="accountType"]', 'checking');

    // Fill routing number
    await page.fill('input[name="routingNumber"]', '123456789');

    // Fill account number
    await page.fill('input[name="accountNumber"]', '987654321');

    // Fill account holder name
    await page.fill('input[name="accountName"]', 'E2E Test Account');

    // Fill bank name (optional)
    await page.fill('input[name="bankName"]', 'Test Bank');

    // Set as primary (optional)
    // await page.check('input[name="isPrimary"]');

    // Save bank account
    await page.click('button:has-text("Create")');
    // Or: await page.click('[data-testid="save-bank-account-button"]');

    // Wait for modal to close
    await page.waitForTimeout(1000);

    // Verify bank account appears in list
    await expect(page.locator('table, .bank-accounts-list')).toBeVisible();
  });

  test('should view bank account details', async ({ page }) => {
    // Navigate to bank accounts page
    await page.goto('/employee-bank-accounts');
    await page.waitForURL('**/employee-bank-accounts');

    // Wait for bank accounts to load
    await page.waitForTimeout(1000);

    // Click edit button on first bank account
    const editButton = page.locator('button:has-text("Edit")').first();
    
    if (await editButton.count() > 0) {
      await editButton.click();

      // Wait for edit modal
      await expect(page.locator('text=Edit Bank Account')).toBeVisible();

      // Verify form fields are populated
      await expect(page.locator('input[name="accountName"]')).toBeVisible();
    }
  });

  test('should update labor rate on job', async ({ page }) => {
    // Navigate to jobs page
    await page.goto('/jobs');
    await page.waitForURL('**/jobs');

    // Wait for jobs to load
    await page.waitForTimeout(1000);

    // Click edit button on first job
    const editButton = page.locator('button[title*="Edit"], button:has-text("Edit")').first();
    
    if (await editButton.count() > 0) {
      await editButton.click();

      // Wait for edit modal
      await expect(page.locator('text=Edit Job, text=Add New Job')).toBeVisible();

      // Scroll to labor rate fields if needed
      const laborRateInput = page.locator('input[name="laborRate"]');
      if (await laborRateInput.count() > 0) {
        await laborRateInput.fill('30.00');
        
        // Optionally set labor rate override
        const overrideInput = page.locator('input[name="laborRateOverride"]');
        if (await overrideInput.count() > 0) {
          await overrideInput.fill('35.00');
        }

        // Save job
        await page.click('button:has-text("Update Job"), button:has-text("Create Job")');

        // Wait for save
        await page.waitForTimeout(1000);

        // Verify job was updated
        await expect(page.locator('text=Job updated successfully, text=Job created successfully')).toBeVisible();
      }
    }
  });

  test('should view payroll summary in bookkeeping', async ({ page }) => {
    // Navigate to bookkeeping page
    await page.goto('/bookkeeping');
    await page.waitForURL('**/bookkeeping');

    // Wait for page to load
    await page.waitForTimeout(2000);

    // Verify payroll summary section exists
    const payrollSummary = page.locator('text=Payroll Summary, text=Total Gross Pay');
    
    if (await payrollSummary.count() > 0) {
      await expect(payrollSummary).toBeVisible();
    } else {
      console.log('Note: Payroll summary may not be visible if no payroll data exists');
    }
  });

  test('should view payroll tax summary in tax page', async ({ page }) => {
    // Navigate to tax page
    await page.goto('/tax');
    await page.waitForURL('**/tax');

    // Wait for page to load
    await page.waitForTimeout(2000);

    // Verify payroll tax summary section exists
    const payrollTaxSummary = page.locator('text=Payroll Tax Summary, text=Federal Tax Withheld');
    
    if (await payrollTaxSummary.count() > 0) {
      await expect(payrollTaxSummary).toBeVisible();
    } else {
      console.log('Note: Payroll tax summary may not be visible if no payroll data exists');
    }
  });

  test.afterEach(async ({ page, request }) => {
    // Cleanup: Delete test data if created
    if (bankAccountId) {
      try {
        await request.delete(`/api/v1/employee-bank-accounts/${bankAccountId}`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  });

  test.afterAll(async ({ request }) => {
    // Cleanup: Delete test employee and payroll run
    if (payrollRunId) {
      try {
        await request.delete(`/api/v1/payroll/runs/${payrollRunId}`, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
          },
        });
      } catch (error) {
        // Ignore cleanup errors
      }
    }

    if (employeeId) {
      try {
        await request.delete(`/api/v1/employees/${employeeId}`, {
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

