# Admin App Playwright E2E Tests

## Overview

This suite covers the entire Service Department Admin Dashboard across two complementary Playwright projects configured in `playwright.config.js`:

1. **`chromium`** — Fast, deterministic browser E2E suite served via `scripts/serve-renderer.js` (`http://127.0.0.1:4173`), using a stateful in-memory mock API fixture (`e2e/fixtures/mockApi.js`) by default.
2. **`electron`** — Launches the real Electron desktop binary via Playwright `_electron.launch` to verify `BrowserWindow` settings, `window.electronAPI` preload IPC, `file://` + `HashRouter` reloads, and zero uncaught errors.

## Running Tests

```bash
cd admin-app

# Run Chromium E2E suite (builds renderer bundle automatically)
npm run test:e2e

# Run Electron desktop E2E smoke test
npm run test:e2e:electron

# Run both Chromium and Electron E2E suites
npm run test:e2e:all

# Run a single spec file
npx playwright test e2e/auth-workflow.spec.js --project=chromium

# Run against a live local backend instead of stateful mocks
E2E_LIVE_BACKEND=true TEST_API_BASE_URL=http://localhost:4000/api/v1 TEST_API_KEY=<your-key> npm run test:e2e
```

## Test Suites

- `e2e/auth-workflow.spec.js` — API-key login, URL input typing (`/`), password toggle, invalid/non-admin error states, reload session persistence, and logout.
- `e2e/all-pages-smoke.spec.js` — Visits all 23 sidebar routes asserting zero page errors and zero ErrorBoundary crashes, tests sidebar filtering, Dark/Light theme switching, keyboard shortcuts, and Master AI Chat.
- `e2e/customer-workflow.spec.js` — Customer CRUD (list, search, create, edit, delete).
- `e2e/job-workflow.spec.js` — Job CRUD (list, search, create, labor-rate edit, Escape modal close, schedule, delete).
- `e2e/invoice-workflow.spec.js` — Invoice view, search, generate from job, approve, mark paid, and accessible Void Invoice modal.
- `e2e/payroll-workflow.spec.js` — Payroll run create/preview/view/approve/process, employee payroll history modal, employee bank accounts CRUD, and bookkeeping/tax summaries.
- `e2e/electron-app.spec.js` — Real Electron desktop app launch, preload bridge, and `file://` HashRouter reload verification.
