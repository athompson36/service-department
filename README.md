# Service Department

This repository is a **Cursor-ready starter project** for building an AI-assisted field operations system
for Rod's electrical business, **Service Department**.

The goal is to consolidate quoting, job tracking, materials, scheduling, invoicing, and compliance into
a single system with a mobile-first experience (iPhone/Apple Watch) and a web dashboard.

This starter focuses on **architecture, documentation, and API skeletons** so that Cursor can quickly
flesh out implementation details.

## High-Level Vision

For Rod, the app should feel like:

> “I walk around a job, talk to my phone/watch, take a few pics, and the system just handles it:
> materials list, quote, schedule, invoice, reminders, and supplier payments. I just approve.”

Core loops:

1. **Capture** – Customer intake text, job site photos, voice notes, plans, business card photo.
2. **Understand** – AI turns this into structured job, customer, billing, and materials data.
3. **Act** – System proposes quotes, schedules, invoices, supplier payments, reminders.
4. **Approve** – Rod verifies and approves with minimal taps.
5. **Sync** – Data flows to accounting, calendar, bank, suppliers, and docs.

## Repository Layout

- `backend/` – TypeScript + Express API skeleton and domain models.
- `docs/` – Product vision, requirements, data model, and integration notes.
- `service-dep-docs/` – Real business data (material lists, forms, etc.)
- `docker-compose.yml` – Docker configuration for deployment
- `docker/` – Docker documentation and guides
- `cursor/` – Context hints and working notes for developing this project inside Cursor.

## Prerequisites

### For Local Development

- **Node.js**: Version 20.19+, 22.12+, or 24.0+ (required for Prisma 7.1.0)
  - Check your version: `node --version`
  - If using nvm: `nvm install 20` or `nvm install 22`
- **PostgreSQL**: Version 12+ (or use Docker)
- **npm**: Version 8+ (comes with Node.js)

### For Docker Deployment

- **Docker**: Version 20.10+
- **Docker Compose**: Version 2.0+
- Node.js version is handled automatically by Docker (uses Node 20)

## Getting Started

### Local Development

**Note**: Requires Node.js 20.19+ or 22.12+. If you have an older version, use Docker instead.

```bash
cd backend
npm install
npm run dev
```

**If you get Node.js version errors**, use Docker instead:
```bash
docker-compose up -d
```

This starts a basic Express API with placeholder routes and TODOs. Use Cursor to iteratively implement
the domain logic following the requirements in `docs/`.

### Docker Deployment (fs-dev Server)

Deploy to your Ubuntu server using Docker:

```bash
# Quick deployment
./deploy.sh

# Or manually
docker-compose up -d
docker-compose exec backend npx prisma migrate dev --name init
```

**See**: `DEPLOYMENT.md` for detailed deployment instructions.

**Helper Script**: Use `./docker-helper.sh` for common operations:
```bash
./docker-helper.sh start      # Start services
./docker-helper.sh logs       # View logs
./docker-helper.sh migrate    # Run migrations
./docker-helper.sh backup     # Backup database
```

## Tech Stack

- **Backend:** Node.js 20+ + TypeScript + Express
- **Database:** PostgreSQL 12+ (via Prisma 7.1.0)
- **Auth:** Simple API keys for internal tools, future OAuth if needed
- **AI Layer:** Initially OpenAI API; later, local LLMs hosted on FS-Dev / Mac Studio
- **Mobile App:** To be implemented as a separate repo (likely React Native / Expo or native iOS)
- **Hosting:** FS-Dev Docker stack or Rod's Mac mini (single-tenant), with an option to multi-tenant later

---

See `docs/` for full context.
