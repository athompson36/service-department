# Cursor Context Notes – PROPER Management

Use this file as a quick orientation when opening the project in Cursor.

## Goals

- Build a backend API that can support:
  - Job intake with job site + billing info.
  - Materials standardization and tracking.
  - Quotes, invoices, and supplier payment scheduling.
- Keep the domain logic clean and well-typed (TypeScript).
- Prepare endpoints that will later be consumed by:
  - iOS / watchOS field apps.
  - Web admin dashboard.

## Development Suggestions

1. Start by fleshing out the data model in code using Prisma or Knex.
2. Build basic CRUD endpoints for:
   - Customers
   - Billing profiles
   - Jobs
   - Parts (standard parts)
   - Job materials
3. Implement a simple **Materials Used** API:
   - `POST /jobs/:id/materials`
   - `GET /jobs/:id/materials`
4. Implement an intake endpoint that the text-message link will hit:
   - `POST /intake/job`
   - Accepts JSON with contact, job site address, billing info, and uploaded card metadata.
5. Later, implement integrations:
   - QuickBooks connector
   - Bank connector (Plaid)
   - Email/Calendar connectors

Use the docs in `docs/` as the source of truth for business rules.
