/**
 * Stateful Mock Backend Fixture for Admin App Playwright E2E Tests
 *
 * Intercepts all `/api/v1/**` and `/api/**` calls with deterministic, stateful
 * in-memory data so every E2E workflow runs fast and hermetically without
 * requiring an external server. Set `E2E_LIVE_BACKEND=true` to bypass mocking.
 */

const TEST_API_KEY = process.env.TEST_API_KEY || 'tsd_e2e_test_admin_api_key_0000000000000000000000000000000000000000';
const TEST_STAFF_KEY = 'tsd_e2e_test_staff_api_key_0000000000000000000000000000000000000000';
const TEST_API_BASE_URL = process.env.TEST_API_BASE_URL || 'http://127.0.0.1:4000/api/v1';

function createInitialState() {
  const now = new Date().toISOString();
  const customers = [
    {
      id: 'cust-1',
      name: 'Acme Industrial Electric',
      primaryEmail: 'billing@acmeelectric.example',
      phone: '555-201-4400',
      addressLine1: '100 Main St',
      city: 'Austin',
      state: 'TX',
      zipCode: '78701',
      notes: 'Preferred commercial client',
      createdAt: now,
      _count: { jobs: 2 },
    },
    {
      id: 'cust-2',
      name: 'Sunset Property Group',
      primaryEmail: 'ops@sunsetgroup.example',
      phone: '555-309-8800',
      addressLine1: '420 Oak Ave',
      city: 'Dallas',
      state: 'TX',
      zipCode: '75201',
      notes: 'Net-30 billing',
      createdAt: now,
      _count: { jobs: 1 },
    },
  ];

  const employees = [
    {
      id: 'emp-1',
      name: 'Jordan Rivera',
      email: 'jordan@servicedepartment.example',
      phone: '555-801-1100',
      role: 'staff',
      employeeId: 'EMP-001',
      hourlyRate: 42.5,
      payType: 'hourly',
      isActive: true,
      licenses: [],
      createdAt: now,
    },
    {
      id: 'emp-2',
      name: 'Alex Morgan',
      email: 'alex@servicedepartment.example',
      phone: '555-802-2200',
      role: 'admin',
      employeeId: 'EMP-002',
      hourlyRate: 55.0,
      payType: 'hourly',
      isActive: true,
      licenses: [],
      createdAt: now,
    },
  ];

  const jobs = [
    {
      id: 'job-1',
      jobNumber: 'JOB-2026-001',
      customerId: 'cust-1',
      customer: customers[0],
      status: 'complete',
      jobType: 'commercial',
      jobSiteAddressLine1: '100 Main St',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      laborRate: 125.0,
      laborRateOverride: false,
      notes: 'Main 400A panel upgrade',
      scheduledFor: now,
      createdAt: now,
    },
    {
      id: 'job-2',
      jobNumber: 'JOB-2026-002',
      customerId: 'cust-2',
      customer: customers[1],
      status: 'scheduled',
      jobType: 'service',
      jobSiteAddressLine1: '420 Oak Ave',
      city: 'Dallas',
      state: 'TX',
      postalCode: '75201',
      laborRate: 110.0,
      laborRateOverride: false,
      notes: 'Emergency lighting inspection',
      scheduledFor: now,
      createdAt: now,
    },
  ];

  const quotes = [
    {
      id: 'quote-1',
      quoteNumber: 'QT-2026-001',
      jobId: 'job-1',
      job: jobs[0],
      status: 'draft',
      subtotal: 2400,
      tax: 198,
      total: 2598,
      laborHours: 12,
      laborRate: 125,
      notes: 'Includes breaker hardware',
      createdAt: now,
    },
  ];

  const invoices = [
    {
      id: 'inv-1',
      invoiceNumber: 'INV-2026-001',
      jobId: 'job-1',
      job: jobs[0],
      customerId: 'cust-1',
      customer: customers[0],
      status: 'draft',
      subtotal: 2400,
      tax: 198,
      total: 2598,
      dueDate: now,
      lineItemsJson: JSON.stringify([
        { description: '400A Panel Upgrade Labor', quantity: 12, unitPrice: 125, total: 1500 },
        { description: 'Switchgear Materials', quantity: 1, unitPrice: 900, total: 900 },
      ]),
      notes: 'Thank you for your business',
      createdAt: now,
    },
  ];

  const payrollRuns = [
    {
      id: 'run-1',
      runNumber: 'PR-2026-001',
      periodStart: '2026-12-01T00:00:00.000Z',
      periodEnd: '2026-12-14T00:00:00.000Z',
      payDate: '2026-12-18T00:00:00.000Z',
      status: 'calculated',
      employeeCount: 2,
      totalGrossPay: 6800,
      totalTaxes: 1240,
      totalDeductions: 260,
      totalNetPay: 5300,
      entries: [
        {
          id: 'entry-1',
          userId: 'emp-1',
          user: employees[0],
          regularHours: 80,
          overtimeHours: 4,
          grossPay: 3655,
          totalTaxes: 680,
          totalDeductions: 120,
          netPay: 2855,
          paymentStatus: 'pending',
          payrollRun: { runNumber: 'PR-2026-001', payDate: '2026-12-18T00:00:00.000Z' },
        },
      ],
    },
  ];

  const employeeBankAccounts = [
    {
      id: 'eba-1',
      userId: 'emp-1',
      user: employees[0],
      accountType: 'checking',
      accountNumber: '****4321',
      routingNumber: '****',
      accountName: 'Jordan Rivera',
      bankName: 'First National Bank',
      isPrimary: true,
      isActive: true,
      createdAt: now,
    },
  ];

  const parts = [
    {
      id: 'part-1',
      partNumber: 'SQD-QO2100',
      name: 'Square D 100A 2-Pole Breaker',
      category: 'Breakers',
      defaultUnit: 'ea',
      isCommon: true,
      isTruckStock: true,
      description: '100A QO plug-in circuit breaker',
    },
  ];

  const schedules = [
    {
      id: 'sched-1',
      jobId: 'job-2',
      job: jobs[1],
      scheduledFor: now,
      durationHours: 3,
      assignedTo: 'Jordan Rivera',
      notes: 'Bring scissor lift',
    },
  ];

  const emails = [
    {
      id: 'email-1',
      to: 'billing@acmeelectric.example',
      from: 'dispatch@servicedepartment.example',
      subject: 'Invoice INV-2026-001 Ready',
      status: 'draft',
      folder: 'drafts',
      bodyText: 'Please review attached invoice.',
      createdAt: now,
    },
  ];

  const timeCards = [
    {
      id: 'tc-1',
      userId: 'emp-1',
      user: employees[0],
      jobId: 'job-1',
      job: jobs[0],
      clockInAt: '2026-12-15T14:00:00.000Z',
      clockOutAt: '2026-12-15T22:00:00.000Z',
      totalMinutes: 480,
      isApproved: true,
    },
  ];

  const aiAgents = [
    {
      id: 'master-ai',
      name: 'Master AI Coordinator',
      description: 'Coordinates operations across agents',
      model: 'gpt-4o',
      enabled: true,
      status: 'active',
    },
    {
      id: 'job-interpretation',
      name: 'Job Interpretation Agent',
      description: 'Extracts scope and materials from job notes',
      model: 'gpt-4o-mini',
      enabled: true,
      status: 'active',
    },
  ];

  const complianceItems = [
    {
      id: 'comp-1',
      title: 'Texas Master Electrician License',
      type: 'license',
      entityName: 'Service Department LLC',
      status: 'active',
      expiresOn: '2027-06-30T00:00:00.000Z',
    },
  ];

  return {
    customers,
    employees,
    jobs,
    quotes,
    invoices,
    payrollRuns,
    employeeBankAccounts,
    parts,
    schedules,
    emails,
    timeCards,
    aiAgents,
    complianceItems,
    nextSeq: 100,
  };
}

async function setupMockApi(page) {
  if (process.env.E2E_LIVE_BACKEND === 'true') {
    return null;
  }

  const state = createInitialState();

  const corsHeaders = (route) => {
    const origin = route.request().headers()['origin'] || 'http://127.0.0.1:4173';
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, x-api-key, x-fstech-token',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    };
  };

  const json = (route, body, status = 200) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      headers: corsHeaders(route),
      body: JSON.stringify(body),
    });

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: corsHeaders(route),
      });
    }

    const url = new URL(req.url());
    const normalizedPath = url.pathname.replace(/^\/api\/v1/, '').replace(/^\/api/, '') || '/';
    const authHeader = req.headers()['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let body = {};
    if (method !== 'GET' && method !== 'HEAD') {
      try {
        body = req.postDataJSON() || {};
      } catch {
        body = {};
      }
    }

    // Auth / current user
    if (normalizedPath === '/users/me' && method === 'GET') {
      if (token === TEST_API_KEY) {
        return json(route, {
          data: {
            id: 'emp-2',
            name: 'Alex Morgan',
            email: 'admin@servicedepartment.example',
            role: 'admin',
          },
        });
      }
      if (token === TEST_STAFF_KEY) {
        return json(route, {
          data: {
            id: 'emp-1',
            name: 'Jordan Rivera',
            email: 'jordan@servicedepartment.example',
            role: 'staff',
          },
        });
      }
      return json(route, { error: { code: 'UNAUTHORIZED', message: 'Invalid API key' } }, 401);
    }

    // Health & Cost Savings
    if (normalizedPath === '/health/system') {
      return json(route, {
        data: {
          overall: 'healthy',
          status: 'healthy',
          uptime: 86400000,
          database: {
            status: 'healthy',
            responseTime: 8,
            connectionCount: 4,
            poolStats: { active: 4, total: 20, usagePercentage: 20 },
          },
          memory: { used: 128 * 1024 * 1024, total: 512 * 1024 * 1024, percentage: 25 },
          cpu: { usage: 14.5 },
          version: '1.0.0',
          timestamp: new Date().toISOString(),
        },
      });
    }
    if (normalizedPath === '/health/database') {
      return json(route, {
        data: {
          status: 'connected',
          responseTime: 8,
          activeConnections: 4,
          poolSize: 20,
        },
      });
    }
    if (normalizedPath === '/health/endpoints') {
      return json(route, {
        data: [
          {
            method: 'GET',
            path: '/api/v1/customers',
            status: 'healthy',
            requestCount: 120,
            responseTime: 18,
            successRate: 100,
            errorRate: 0,
            lastChecked: new Date().toISOString(),
          },
          {
            method: 'GET',
            path: '/api/v1/jobs',
            status: 'healthy',
            requestCount: 95,
            responseTime: 22,
            successRate: 99.5,
            errorRate: 0.5,
            lastChecked: new Date().toISOString(),
          },
        ],
        summary: { total: 2, healthy: 2, degraded: 0, down: 0 },
      });
    }
    if (normalizedPath === '/health/metrics') {
      return json(route, {
        data: {
          totalRequests: 1420,
          errorRate: 0.2,
          avgResponseTime: 24,
          requestsPerMinute: 12,
          endpoints: [],
        },
      });
    }
    if (normalizedPath === '/health/reset-metrics') {
      return json(route, { data: { reset: true } });
    }
    if (normalizedPath === '/cost-savings/summary') {
      return json(route, {
        data: { totalMonthly: 4250, totalYearly: 51000, hoursSaved: 112 },
      });
    }
    if (normalizedPath === '/cost-savings/monthly') {
      return json(route, {
        data: [{ month: '2026-12', savings: 4250 }],
      });
    }

    // Customers CRUD
    if (normalizedPath === '/customers' && method === 'GET') {
      return json(route, { data: state.customers });
    }
    if (normalizedPath === '/customers' && method === 'POST') {
      const created = {
        id: `cust-${++state.nextSeq}`,
        ...body,
        createdAt: new Date().toISOString(),
        _count: { jobs: 0 },
      };
      state.customers.unshift(created);
      return json(route, { data: created }, 201);
    }
    if (normalizedPath === '/customers/bulk-delete' && method === 'POST') {
      const ids = new Set(body.ids || []);
      state.customers = state.customers.filter((c) => !ids.has(c.id));
      return json(route, { data: { deleted: ids.size } });
    }
    const custMatch = normalizedPath.match(/^\/customers\/([^/]+)$/);
    if (custMatch) {
      const id = custMatch[1];
      if (method === 'GET') {
        const found = state.customers.find((c) => c.id === id);
        return found ? json(route, { data: found }) : json(route, { error: { message: 'Not found' } }, 404);
      }
      if (method === 'PUT') {
        const idx = state.customers.findIndex((c) => c.id === id);
        if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
        state.customers[idx] = { ...state.customers[idx], ...body };
        return json(route, { data: state.customers[idx] });
      }
      if (method === 'DELETE') {
        state.customers = state.customers.filter((c) => c.id !== id);
        return json(route, { data: { deleted: true } });
      }
    }

    // Jobs CRUD
    if (normalizedPath === '/jobs' && method === 'GET') {
      return json(route, { data: state.jobs });
    }
    if (normalizedPath === '/jobs' && method === 'POST') {
      const cust = state.customers.find((c) => c.id === body.customerId) || state.customers[0];
      const created = {
        id: `job-${++state.nextSeq}`,
        jobNumber: `JOB-2026-${state.nextSeq}`,
        status: 'lead',
        ...body,
        customer: cust,
        createdAt: new Date().toISOString(),
      };
      state.jobs.unshift(created);
      return json(route, { data: created }, 201);
    }
    const jobStatusMatch = normalizedPath.match(/^\/jobs\/([^/]+)\/status$/);
    if (jobStatusMatch && method === 'PATCH') {
      const idx = state.jobs.findIndex((j) => j.id === jobStatusMatch[1]);
      if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
      state.jobs[idx] = { ...state.jobs[idx], status: body.status };
      return json(route, { data: state.jobs[idx] });
    }
    const jobGenInvMatch = normalizedPath.match(/^\/(?:invoices\/)?jobs\/([^/]+)\/generate-invoice$/);
    if (jobGenInvMatch && method === 'POST') {
      const job = state.jobs.find((j) => j.id === jobGenInvMatch[1]) || state.jobs[0];
      const created = {
        id: `inv-${++state.nextSeq}`,
        invoiceNumber: `INV-2026-${state.nextSeq}`,
        jobId: job.id,
        job,
        customerId: job.customerId,
        customer: job.customer,
        status: 'draft',
        subtotal: 1200,
        tax: 99,
        total: 1299,
        dueDate: new Date().toISOString(),
        lineItemsJson: '[]',
        notes: body.notes || 'Generated from job',
        createdAt: new Date().toISOString(),
      };
      state.invoices.unshift(created);
      return json(route, { data: created }, 201);
    }
    const jobMatch = normalizedPath.match(/^\/jobs\/([^/]+)$/);
    if (jobMatch) {
      const id = jobMatch[1];
      if (method === 'GET') {
        const found = state.jobs.find((j) => j.id === id);
        return found ? json(route, { data: found }) : json(route, { error: { message: 'Not found' } }, 404);
      }
      if (method === 'PUT') {
        const idx = state.jobs.findIndex((j) => j.id === id);
        if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
        state.jobs[idx] = { ...state.jobs[idx], ...body };
        return json(route, { data: state.jobs[idx] });
      }
      if (method === 'DELETE') {
        state.jobs = state.jobs.filter((j) => j.id !== id);
        return json(route, { data: { deleted: true } });
      }
    }

    // Invoices CRUD
    if (normalizedPath === '/invoices' && method === 'GET') {
      return json(route, { data: state.invoices });
    }
    const invActionMatch = normalizedPath.match(/^\/invoices\/([^/]+)\/(approve|mark-paid|void)$/);
    if (invActionMatch && method === 'POST') {
      const [, id, action] = invActionMatch;
      const idx = state.invoices.findIndex((i) => i.id === id);
      if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
      const statusMap = { approve: 'sent', 'mark-paid': 'paid', void: 'void' };
      state.invoices[idx] = {
        ...state.invoices[idx],
        status: statusMap[action],
        ...(body.reason ? { voidReason: body.reason } : {}),
      };
      return json(route, { data: state.invoices[idx] });
    }
    const invMatch = normalizedPath.match(/^\/invoices\/([^/]+)$/);
    if (invMatch) {
      const id = invMatch[1];
      if (method === 'GET') {
        const found = state.invoices.find((i) => i.id === id);
        return found ? json(route, { data: found }) : json(route, { error: { message: 'Not found' } }, 404);
      }
      if (method === 'PUT') {
        const idx = state.invoices.findIndex((i) => i.id === id);
        if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
        state.invoices[idx] = { ...state.invoices[idx], ...body };
        return json(route, { data: state.invoices[idx] });
      }
      if (method === 'DELETE') {
        state.invoices = state.invoices.filter((i) => i.id !== id);
        return json(route, { data: { deleted: true } });
      }
    }

    // Quotes CRUD
    if (normalizedPath === '/quotes' && method === 'GET') {
      return json(route, { data: state.quotes });
    }
    const quoteActionMatch = normalizedPath.match(/^\/quotes\/([^/]+)\/(approve|reject)$/);
    if (quoteActionMatch && method === 'POST') {
      const [, id, action] = quoteActionMatch;
      const idx = state.quotes.findIndex((q) => q.id === id);
      if (idx !== -1) {
        state.quotes[idx] = { ...state.quotes[idx], status: action === 'approve' ? 'approved' : 'rejected' };
        return json(route, { data: state.quotes[idx] });
      }
    }

    // Employees
    if (normalizedPath === '/employees' && method === 'GET') {
      return json(route, { data: state.employees });
    }
    if (normalizedPath === '/employees' && method === 'POST') {
      const created = { id: `emp-${++state.nextSeq}`, isActive: true, ...body, apiKey: 'tsd_generated_key_1234' };
      state.employees.push(created);
      return json(route, { data: created }, 201);
    }
    const empTcMatch = normalizedPath.match(/^\/employees\/([^/]+)\/time-cards$/);
    if (empTcMatch && method === 'GET') {
      return json(route, { data: state.timeCards.filter((tc) => tc.userId === empTcMatch[1]) });
    }
    const empMatch = normalizedPath.match(/^\/employees\/([^/]+)$/);
    if (empMatch) {
      const id = empMatch[1];
      if (method === 'GET') {
        const found = state.employees.find((e) => e.id === id);
        return found ? json(route, { data: found }) : json(route, { error: { message: 'Not found' } }, 404);
      }
      if (method === 'PUT') {
        const idx = state.employees.findIndex((e) => e.id === id);
        if (idx !== -1) state.employees[idx] = { ...state.employees[idx], ...body };
        return json(route, { data: state.employees[idx] });
      }
      if (method === 'DELETE') {
        state.employees = state.employees.filter((e) => e.id !== id);
        return json(route, { data: { deleted: true } });
      }
    }

    // Payroll
    if (normalizedPath === '/payroll/runs' && method === 'GET') {
      return json(route, { runs: state.payrollRuns, total: state.payrollRuns.length, limit: 50, offset: 0 });
    }
    if (normalizedPath === '/payroll/runs' && method === 'POST') {
      const created = {
        id: `run-${++state.nextSeq}`,
        runNumber: `PR-2026-${state.nextSeq}`,
        periodStart: body.periodStart,
        periodEnd: body.periodEnd,
        payDate: body.payDate,
        status: 'calculated',
        employeeCount: state.employees.length,
        totalGrossPay: 7200,
        totalTaxes: 1320,
        totalDeductions: 280,
        totalNetPay: 5600,
        entries: state.payrollRuns[0].entries,
      };
      state.payrollRuns.unshift(created);
      return json(route, created, 201);
    }
    if (normalizedPath === '/payroll/calculate' && method === 'POST') {
      return json(route, {
        employeeCount: state.employees.length,
        totalGross: 7200,
        totalNet: 5600,
      });
    }
    const runActionMatch = normalizedPath.match(/^\/payroll\/runs\/([^/]+)\/(approve|process)$/);
    if (runActionMatch && method === 'POST') {
      const [, id, action] = runActionMatch;
      const idx = state.payrollRuns.findIndex((r) => r.id === id);
      if (idx === -1) return json(route, { error: { message: 'Not found' } }, 404);
      state.payrollRuns[idx] = {
        ...state.payrollRuns[idx],
        status: action === 'approve' ? 'approved' : 'paid',
      };
      return json(route, state.payrollRuns[idx]);
    }
    const runDetailMatch = normalizedPath.match(/^\/payroll\/runs\/([^/]+)$/);
    if (runDetailMatch && method === 'GET') {
      const found = state.payrollRuns.find((r) => r.id === runDetailMatch[1]);
      return found ? json(route, found) : json(route, { error: { message: 'Not found' } }, 404);
    }
    const empPayrollHist = normalizedPath.match(/^\/payroll\/employees\/([^/]+)\/history$/);
    if (empPayrollHist && method === 'GET') {
      return json(route, { entries: state.payrollRuns[0].entries, total: 1 });
    }

    // Employee Bank Accounts
    if (normalizedPath === '/employee-bank-accounts' && method === 'GET') {
      return json(route, state.employeeBankAccounts);
    }
    if (normalizedPath === '/employee-bank-accounts' && method === 'POST') {
      const user = state.employees.find((e) => e.id === body.userId) || state.employees[0];
      const created = {
        id: `eba-${++state.nextSeq}`,
        userId: body.userId,
        user,
        accountType: body.accountType || 'checking',
        accountNumber: `****${String(body.accountNumber || '0000').slice(-4)}`,
        routingNumber: '****',
        accountName: body.accountName,
        bankName: body.bankName || '',
        isPrimary: Boolean(body.isPrimary),
        isActive: true,
      };
      state.employeeBankAccounts.unshift(created);
      return json(route, created, 201);
    }
    const ebaMatch = normalizedPath.match(/^\/employee-bank-accounts\/([^/]+)$/);
    if (ebaMatch) {
      const id = ebaMatch[1];
      if (method === 'GET') {
        const found = state.employeeBankAccounts.find((a) => a.id === id);
        return found ? json(route, found) : json(route, { error: { message: 'Not found' } }, 404);
      }
      if (method === 'PUT') {
        const idx = state.employeeBankAccounts.findIndex((a) => a.id === id);
        if (idx !== -1) state.employeeBankAccounts[idx] = { ...state.employeeBankAccounts[idx], ...body };
        return json(route, state.employeeBankAccounts[idx]);
      }
      if (method === 'DELETE') {
        state.employeeBankAccounts = state.employeeBankAccounts.filter((a) => a.id !== id);
        return route.fulfill({ status: 204 });
      }
    }

    // Parts / Materials
    if (normalizedPath === '/parts' && method === 'GET') {
      return json(route, { data: state.parts });
    }

    // Scheduling
    if (normalizedPath === '/scheduling' || normalizedPath === '/scheduling/upcoming') {
      if (method === 'POST') {
        const created = { id: `sched-${++state.nextSeq}`, ...body };
        state.schedules.unshift(created);
        return json(route, { data: created }, 201);
      }
      return json(route, { data: state.schedules });
    }

    // Emails
    if (normalizedPath === '/emails' && method === 'GET') {
      return json(route, { data: state.emails });
    }

    // Time cards
    if (normalizedPath === '/time-cards' && method === 'GET') {
      return json(route, { data: state.timeCards });
    }

    // Payments
    if (normalizedPath.startsWith('/payments')) {
      return json(route, {
        data: [
          {
            id: 'pay-1',
            amount: 2598,
            status: 'scheduled',
            paymentDate: new Date().toISOString(),
            customerName: 'Acme Industrial Electric',
            invoiceNumber: 'INV-2026-001',
            supplier: { name: 'Consolidated Electrical Supply' },
          },
        ],
        summary: { totalInflow: 2598, totalOutflow: 950, netCashFlow: 1648 },
      });
    }

    // AI Agents & Master AI
    if (normalizedPath === '/ai-agents' && method === 'GET') {
      return json(route, { data: state.aiAgents });
    }
    if (normalizedPath.startsWith('/master-ai/chat')) {
      if (normalizedPath.includes('stream')) {
        const reply = 'All systems are healthy. You have 2 active jobs and 2 customers.';
        return route.fulfill({
          status: 200,
          contentType: 'text/event-stream',
          headers: corsHeaders(route),
          body:
            `data: ${JSON.stringify({ type: 'chunk', content: reply })}\n\n` +
            `data: ${JSON.stringify({ type: 'complete', response: reply, commands: [] })}\n\n`,
        });
      }
      return json(route, {
        data: { response: 'All systems are healthy. You have 2 active jobs and 2 customers.' },
      });
    }

    // Bookkeeping & Tax
    if (normalizedPath === '/bookkeeping/payroll-summary') {
      return json(route, {
        data: { totalGrossPay: 6800, totalNetPay: 5300, totalTaxes: 1240, runCount: 1 },
      });
    }
    if (normalizedPath.startsWith('/bookkeeping')) {
      return json(route, {
        data: {
          revenue: 42500,
          expenses: 18400,
          netIncome: 24100,
          entries: [],
          trends: [],
        },
      });
    }
    if (normalizedPath === '/tax/payroll-tax-summary') {
      return json(route, {
        data: { federalTaxWithheld: 820, stateTaxWithheld: 0, socialSecurityTax: 420, medicareTax: 98 },
      });
    }
    if (normalizedPath.startsWith('/tax')) {
      return json(route, {
        data: {
          totalIncome: 42500,
          totalDeductions: 18400,
          taxableIncome: 24100,
          estimatedTax: 5302,
          salesTaxCollected: 3506,
        },
      });
    }

    // Compliance & Legal
    if (normalizedPath.startsWith('/compliance')) {
      return json(route, { data: state.complianceItems });
    }
    if (normalizedPath.startsWith('/legal')) {
      return json(route, { data: [] });
    }

    // Sync, QuickBooks & Plaid Bank Accounts
    if (normalizedPath === '/quickbooks/status') {
      return json(route, {
        data: { configured: false, connected: false, lastSync: null },
      });
    }
    if (normalizedPath === '/quickbooks/reconciliation') {
      return json(route, {
        data: {
          invoices: { synced: 1, total: state.invoices.length, pending: 0, errors: 0 },
          supplierInvoices: { synced: 0, total: 0, pending: 0, errors: 0 },
        },
      });
    }
    if (normalizedPath === '/quickbooks/reconciliation/pending') {
      return json(route, {
        data: { invoices: [], supplierInvoices: [] },
      });
    }
    if (normalizedPath === '/bank-accounts') {
      return json(route, { data: [] });
    }
    if (normalizedPath.startsWith('/sync') || normalizedPath.startsWith('/quickbooks')) {
      return json(route, {
        data: { configured: false, connected: false, lastSync: null, status: 'idle', history: [] },
      });
    }

    // Reports
    if (normalizedPath.startsWith('/reports')) {
      return json(route, {
        data: {
          totalRevenue: 42500,
          totalExpenses: 18400,
          netProfit: 24100,
          period: 'last_30_days',
          items: [],
        },
      });
    }

    // Database utilities & Service control
    if (normalizedPath === '/database-utilities/status') {
      return json(route, {
        success: true,
        data: {
          tables: [
            { table: 'customer', count: state.customers.length, status: 'ok' },
            { table: 'job', count: state.jobs.length, status: 'ok' },
          ],
          totalRecords: state.customers.length + state.jobs.length,
          timestamp: new Date().toISOString(),
        },
      });
    }
    if (normalizedPath === '/database-utilities/backup-status') {
      return json(route, {
        success: true,
        data: {
          tables: [],
          fullDatabase: { hasBackup: true, isCurrent: true, backupCount: 1, latestBackup: null },
        },
      });
    }
    if (normalizedPath === '/service/status') {
      return json(route, {
        success: true,
        data: { status: 'running', healthy: true, uptime: '24h 12m' },
      });
    }
    if (normalizedPath === '/service/processes') {
      return json(route, {
        success: true,
        data: { processes: [], summary: { total: 2, running: 2 } },
      });
    }

    // Generic fallback so no unhandled endpoint causes noise
    return json(route, { data: [] });
  });

  return state;
}

async function loginAsAdmin(page, apiKey = TEST_API_KEY, apiBaseUrl = TEST_API_BASE_URL) {
  await page.goto('/');
  const loginForm = page.locator('[data-testid="login-form"]');
  if (await loginForm.isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.fill('[data-testid="api-url-input"]', apiBaseUrl);
    await page.fill('[data-testid="api-key-input"]', apiKey);
    await page.click('[data-testid="login-button"]');
  }
  await page.locator('[data-testid="admin-app-shell"]').waitFor({ state: 'visible', timeout: 10000 });
}

module.exports = {
  TEST_API_KEY,
  TEST_STAFF_KEY,
  TEST_API_BASE_URL,
  setupMockApi,
  loginAsAdmin,
};
