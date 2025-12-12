# The Service Department OS

This repository is a **Cursor-ready starter project** for building an AI-assisted field operations system
for Rod's electrical business, **The Service Department**.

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

## Getting Started

### Local Development

```bash
cd backend
npm install
npm run dev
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

## Tech Stack (initial recommendation)

- **Backend:** Node.js + TypeScript + Express
- **Database:** PostgreSQL (via Prisma or Knex, TBD)
- **Auth:** Simple API keys for internal tools, future OAuth if needed
- **AI Layer:** Initially OpenAI API; later, local LLMs hosted on FS-Dev / Mac Studio
- **Mobile App:** To be implemented as a separate repo (likely React Native / Expo or native iOS)
- **Hosting:** FS-Dev Docker stack or Rod's Mac mini (single-tenant), with an option to multi-tenant later

---

See `docs/` for full context.
