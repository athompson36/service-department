# Product Vision – PROPER Management

## Summary

PROPER Management is a single, integrated system for running Rod's electrical business.

Rod is a master electrician with his own shop, two journeymen, and part-time office staff. The app's job
is to **replace most of the office overhead**, not add more admin work.

The core experience:

- Customer reaches out → system collects contact + job + billing info automatically.
- Rod walks the job with his iPhone or Apple Watch → takes photos, talks out loud → app understands the job.
- System proposes materials, labor, quote, schedule, invoice, and supplier payments.
- Rod approves with a couple of taps.
- Everything syncs to accounting, bank, calendar, and vendors.
- App tracks licenses, vehicles, compliance dates, and keeps Rod out of trouble.

## Primary User: Rod (Owner / Master Electrician)

Rod's priorities:

- Spend as much time as possible doing **electrical work**, not paperwork.
- Avoid **forgetting**:
  - who to bill
  - which address is billable vs job site
  - which supplier invoices are tied to which job
  - license renewals, filings, inspections, etc.
- Get **accurate quotes** out fast.
- Maintain **good cash flow** by syncing supplier payments to customer payments.

The app must feel like a **personal operations manager** in his pocket.

## Secondary Users

- Journeymen / helpers – log time, materials used, photos, quick notes.
- Future office staff (if any) – light oversight instead of manual data entry.
- Accountant / CPA – read-only access for financial exports, not daily usage.

## Key Problems to Solve

1. **Messy intake** – Inconsistent or missing customer info, job site vs billing address confusion.
2. **Slow quoting** – Manual measurements, takeoffs, calls to supply houses, and document writing.
3. **Scheduling chaos** – Double booking, conflicts between personal and work calendar, lack of field visibility.
4. **Fragmented billing** – Invoices in one system, supplier bills in another, truck stock in Rod's head.
5. **Compliance risk** – Licenses, vehicle registrations, and business filings easy to forget.
6. **Tool sprawl** – Multiple disconnected apps for notes, tasks, emails, quotes, invoices, accounting, etc.

## North Star

> "Rod starts and ends the day feeling *caught up* instead of *buried*."

If the system regularly surfaces:
- what needs attention,
- what is already handled,
- and what is at risk,

then it is delivering real value.

## Out of Scope (for now)

- Full mobile UI implementation – this repo is backend + docs.
- Multi-tenant SaaS platform – initial build is for a single company (PROPER Management).
- Complex payroll, HR, or benefits management – integrate with existing tools if needed later.
