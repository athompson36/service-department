# Requirements – PROPER Management (Initial Pass)

This document captures the initial functional and non-functional requirements based on conversations
with Rod and Andrew.

## 1. Customer Intake & Billing Info

### 1.1 Intake Link

- System can send a **text message** to new or existing customers with a secure link.
- The link opens a form that collects:
  - Contact name
  - Phone number
  - Job site address (physical address where work will be done)
  - Billing name
  - Billing address
  - Billing email (for invoicing)
  - Optional business card photo or document upload

### 1.2 Billing Info Capture in App

- If the customer does not fill out the form, Rod can:
  - Enter the data manually, or
  - Take a photo of a business card.
- The system uses OCR to extract name, company, address, email, and populate fields.

### 1.3 Data Model Requirements

- `Customer` entity must support multiple billing profiles (e.g. GC vs property manager).
- `Job` entity must reference:
  - primary contact
  - job site address
  - billing profile (name, address, email)

## 2. Materials & Standard Parts

### 2.1 Standard Parts Database

- A normalized table of parts, initially imported from supply house price sheets / APIs.
- Fields:
  - part_id
  - name/description
  - category (wire, breaker, device, etc.)
  - supplier(s) and supplier part numbers
  - cost (possibly tiered or time-stamped)
  - markup rules or price tier
  - flags: common item, truck stock, special order

### 2.2 Materials Used Tab

- Each job has a **Materials Used** tab.
- Features:
  - "Most Used Items" list at the top, configurable and auto-learned over time.
  - Searchable list of all standard parts.
  - Quantity entry for each item.
  - Source field:
    - Truck stock
    - Supplier/PO
    - Mixed (system can internally split lines)
- The tab must be optimized for **fast field use** on a phone:

  - Big touch targets
  - Simple quantity adjusters (+/-)
  - Optional voice input: "Add 40 ft of 12/2 from truck stock."

### 2.3 Integration with Inventory and Financials

- Items sourced from **truck stock** decrement inventory.
- Items sourced from **PO** are linked to specific supplier invoices.
- Materials on the job feed into:
  - Customer invoice line items.
  - Supplier payment calculations.

## 3. Quoting & Estimating

- Use AI to interpret photos, voice notes, and job notes into:
  - A structured scope of work.
  - An initial suggested materials list.
  - Labor estimates based on Rod's rules (role, complexity, time).
- Apply quoting rules:
  - Materials markups
  - Minimum charges
  - Service call fees
  - Emergency/same day multipliers
- Generate a **branded quote** that can be sent by email/text.

## 4. Scheduling

- Two-way calendar sync (Google, iCloud, etc.).
- Job scheduling:
  - Assign to one or more crew members.
  - Consider travel time and estimated duration.
- Conflict detection:
  - Personal vs work calendar conflicts flagged for Rod.
- Rescheduling support with minimal friction.

## 5. Invoicing & Supplier Payments

### 5.1 Invoicing

- A job marked as complete triggers an **invoice draft** based on:
  - Materials used.
  - Labor logged.
  - Job-specific fees (mileage, permits, etc.).
- Rod reviews and approves invoice before sending.
- Invoice is emailed to the **billing email** on file.
- Support links for online payment (Stripe, etc.)

### 5.2 Supplier Payments Tied to Customer Payments

- For each job, track:
  - Which POs / supplier invoices are associated.
- When a customer pays their invoice:
  - System matches payment to job/work order number.
  - System identifies related supplier invoices.
  - System schedules payments to suppliers accordingly, following rules:
    - Pay immediately upon clearing, or
    - Pay on a certain schedule (e.g. weekly batch) but **not before** customer payment.

## 6. Integrations

### 6.1 Accounting

- Initial integration: QuickBooks Online (QBO) or an equivalent platform.
- Architecture should allow QuickBooks to be optional:
  - The OS can handle invoicing and AP/AR.
  - QBO can be used as a sink for financial summaries or detailed entries.

### 6.2 Bank

- Use Plaid or similar to connect bank accounts.
- Features:
  - Confirm that customer payments have cleared.
  - Initiate or schedule supplier payments.
  - Provide simple cash flow snapshots.

### 6.3 Calendar & Email

- Calendar: Google Calendar and/or iCloud.
- Email: Gmail / O365, with send-on-behalf-of integration.
- All AI-drafted emails must require user approval before sending.

## 7. Compliance & Reminders

- Entities and dates to track:
  - Master/journeyman/apprentice licenses.
  - Vehicle registrations and inspections.
  - Business entity filings (state, city).
  - Insurance renewals.
- Configurable reminder periods (e.g. 90/60/30 days).
- Ability to attach documents and notes per compliance item.

## 8. Non-Functional Requirements

- Mobile-friendly APIs for future iOS / watchOS clients.
- Data must always be editable and auditable: who changed what, when.
- Clear separation between test and production environments.
- Self-hostable on FS-Dev or a Mac mini.
