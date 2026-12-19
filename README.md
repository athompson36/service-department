# The Service Department OS

Full-stack field-service management, estimating, invoicing, bookkeeping, payroll, compliance, and AI-assistant operations platform for electrical and trade service contracting.

---

## Architecture & Workspace Layout

| Directory | Stack | Purpose | Status |
|---|---|---|---|
| `backend/` | Express + TypeScript + Prisma 6 + PostgreSQL 16 | Core REST API (82 route modules, 32 Prisma models, AI agents, PDF/OCR, payroll, bookkeeping, QuickBooks/Plaid/Google integrations) | Active — Security & compilation hardened |
| `admin-app/` | Electron 28 + React 18 + esbuild + Playwright | Primary desktop/web Admin Dashboard (23 pages, Dark & Light Liquid Glass themes, Master AI chat, Jest + Playwright E2E) | Active — Full refinement & E2E verified |
| `mobile/` | Expo 54 + React Native 0.81 + TypeScript | Field technician mobile app (47 screens: jobs, customers, intake, quotes, invoices, materials, receipts, voice/OCR) | Active — Needs Expo dependency & test completion |
| `admin-app-MacOS/` | SwiftUI (macOS 14+) | Native macOS Admin client | Secondary — Schema/signing remediation tracked in roadmap |
| `admin-app-iPadOS/` | SwiftUI (iPadOS 17+) | Native iPadOS fork | Candidate for consolidation into Multiplatform SwiftUI or PWA |
| `mobile-app-iOS/` | SwiftUI (iOS 17+ / watchOS 10+) | Early native iOS/Watch scaffold | Candidate for retirement in favor of `mobile/` |
| `docs/` | Markdown | Architecture, setup, API, operations, and historical audit documentation | Active — Consolidation tracked in Phase 5 |
| `scripts/` | Node / TypeScript / Bash | Database, deployment, and diagnostic tooling | Active |

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **PostgreSQL 16** (or Docker Desktop for `docker compose up`)

### 1. Backend API
```bash
cd backend
cp .env.example .env    # Configure DATABASE_URL, JWT_SECRET, ENCRYPTION_KEY
npm ci
npx prisma generate
npx prisma db push      # Or: npx prisma migrate deploy
npm run dev             # Starts on http://localhost:4000
```
Health check: `curl http://localhost:4000/health`  
OpenAPI Docs: `http://localhost:4000/api-docs`

### 2. Admin App (Electron + Web Preview)
```bash
cd admin-app
cp .env.example .env
npm ci
npm run build:renderer
npm run serve:e2e       # Browser preview at http://127.0.0.1:4173
# Or launch native desktop shell:
npm start
```

### 3. Docker Compose (Local Postgres + Backend)
```bash
export DB_PASSWORD="your_secure_dev_password"
docker compose up -d --build
```

---

## Testing & Verification

### Admin App Unit & Playwright E2E Tests
```bash
cd admin-app
npm test -- --watchAll=false       # Jest unit tests
npm run test:e2e                   # Full Playwright Chromium E2E suite (all 23 routes + CRUD workflows)
npm run test:e2e:electron          # Real Electron desktop smoke tests via Playwright
```
Set `E2E_LIVE_BACKEND=true` and `TEST_API_KEY=...` to execute Playwright against a live backend instance instead of the stateful mock API fixture.

### Backend Tests
```bash
cd backend
npm test -- --watchAll=false --forceExit
```

---

## Key Documentation

- [Documentation Index](docs/DOCUMENTATION_INDEX.md) — Complete catalog of technical guides
- [API Documentation](docs/API_DOCUMENTATION.md) — Endpoint reference (see also live `/api-docs`)
- [Environment Configuration](docs/ENVIRONMENT_CONFIGURATION.md) — Environment variable reference (match against `backend/.env.example`)
- [Production Deployment](docs/PRODUCTION_DEPLOYMENT.md) — Container, TLS, and production operations
- [Admin App E2E Guide](admin-app/e2e/README.md) — Running & debugging Playwright suites
- [Security Guide](docs/SECURITY.md) — Authentication, encryption, and secrets hygiene
