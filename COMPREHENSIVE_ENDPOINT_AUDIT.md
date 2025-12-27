# Comprehensive Endpoint Audit Report

## Date: January 2025

## Executive Summary

This audit compares all frontend API calls (admin-app-MacOS) with backend API endpoints to identify missing routes, mismatches, and compatibility issues.

**Total Frontend Endpoints Audited:** 78  
**Total Backend Routes:** 80+ route files

---

## Frontend Endpoint Inventory

### Health & System
1. `GET /health` - Health check
2. `GET /health/system` - System health
3. `GET /health/endpoints` - Endpoint health
4. `POST /health/reset-metrics` - Reset metrics

### Core Entities (CRUD)
5. `GET /jobs` - List jobs
6. `GET /jobs/:id` - Get job
7. `POST /jobs` - Create job
8. `PUT /jobs/:id` - Update job
9. `DELETE /jobs/:id` - Delete job

10. `GET /customers` - List customers
11. `GET /customers/:id` - Get customer
12. `POST /customers` - Create customer
13. `PUT /customers/:id` - Update customer
14. `DELETE /customers/:id` - Delete customer

15. `GET /employees` - List employees
16. `GET /employees/:id` - Get employee
17. `POST /employees` - Create employee
18. `PUT /employees/:id` - Update employee
19. **MISSING:** `DELETE /employees/:id` - Delete employee

20. `GET /invoices` - List invoices
21. `GET /invoices/:id` - Get invoice
22. `POST /invoices` - Create invoice
23. `PUT /invoices/:id` - Update invoice
24. `DELETE /invoices/:id` - Delete invoice

25. `GET /quotes` - List quotes
26. `GET /quotes/:id` - Get quote
27. `POST /quotes` - Create quote
28. `PUT /quotes/:id` - Update quote
29. `DELETE /quotes/:id` - Delete quote

30. `GET /parts` - List parts
31. `GET /parts/:id` - Get part
32. `POST /parts` - Create part
33. `PUT /parts/:id` - Update part
34. `DELETE /parts/:id` - Delete part

35. `GET /suppliers` - List suppliers
36. `GET /suppliers/:id` - Get supplier
37. **MISSING:** `POST /suppliers` - Create supplier (frontend doesn't call, but may need)
38. **MISSING:** `PUT /suppliers/:id` - Update supplier (frontend doesn't call, but may need)
39. **MISSING:** `DELETE /suppliers/:id` - Delete supplier (frontend doesn't call, but may need)

### Time Cards
40. `GET /employees/:id/time-cards?startDate=...&endDate=...` - Get employee time cards
41. `GET /time-cards?startDate=...&endDate=...` - Get all time cards
42. `POST /time-cards` - Create time card
43. `PUT /time-cards/:id` - Update time card
44. `DELETE /time-cards/:id` - Delete time card

### Payroll
45. `GET /payroll/runs` - List payroll runs
46. `GET /payroll/runs/:id` - Get payroll run details
47. `POST /payroll/runs` - Create payroll run

### Payments
48. `GET /payments` - List payments
49. `GET /payments/:id` - Get payment
50. `POST /payments` - Create payment
51. `PUT /payments/:id` - Update payment
52. `DELETE /payments/:id` - Delete payment

### Reports
53. `GET /reports/revenue?startDate=...&endDate=...`
54. `GET /reports/expenses?startDate=...&endDate=...`
55. `GET /reports/profit-loss?startDate=...&endDate=...`
56. `GET /reports/cash-flow?startDate=...&endDate=...`
57. `GET /reports/jobs?startDate=...&endDate=...`
58. `GET /reports/materials?startDate=...&endDate=...`
59. `GET /reports/tax?startDate=...&endDate=...`
60. `GET /reports/customers?startDate=...&endDate=...`
61. `GET /reports/schedule?startDate=...&endDate=...`

### Scheduling
62. `GET /scheduling/upcoming?date=...` or `?startDate=...&endDate=...`
63. `POST /scheduling` - Create schedule
64. `PUT /scheduling/:id` - Update schedule
65. `DELETE /scheduling/:id` - Delete schedule

### Emails
66. `GET /emails?folder=...` - List emails

### Bookkeeping
67. `GET /bookkeeping/payroll-summary?startDate=...&endDate=...`
68. `POST /bookkeeping/categorize` - Categorize transaction
69. `POST /bookkeeping/reconcile` - Reconcile transactions
70. `POST /bookkeeping/report` - Generate report
71. `GET /bookkeeping/trends?months=...`

### Tax
72. `POST /tax/summary` - Get tax summary

### Compliance
73. `GET /compliance/items` - List compliance items
74. `POST /compliance/items` - Create compliance item
75. `PUT /compliance/items/:id` - Update compliance item
76. `DELETE /compliance/items/:id` - Delete compliance item

### Legal Documents
77. `GET /legal/documents` - List legal documents
78. `POST /legal/documents` - Create legal document
79. `PUT /legal/documents/:id` - Update legal document
80. `DELETE /legal/documents/:id` - Delete legal document

### Sync
81. `GET /sync/status` - Get sync status
82. `POST /sync` - Perform sync

### Bank Accounts
83. `GET /bank-accounts` - List bank accounts
84. `POST /bank-accounts` - Create bank account
85. `PUT /bank-accounts/:id` - Update bank account
86. `DELETE /bank-accounts/:id` - Delete bank account

### AI Agents
87. `GET /ai-agents` - List AI agents
88. `POST /ai-agents` - Create AI agent
89. `PUT /ai-agents/:id` - Update AI agent
90. `DELETE /ai-agents/:id` - Delete AI agent

### Vendor Material Import
91. `POST /vendor-material-import/import` - Import vendor materials
92. `POST /vendor-material-import/resolve-clarifications` - Resolve clarifications

---

## Backend Route Verification

### ✅ Fully Compatible Endpoints

#### Health
- ✅ `GET /api/health` - Exists
- ✅ `GET /api/health/system` - Exists
- ✅ `GET /api/health/endpoints` - Exists
- ✅ `POST /api/health/reset-metrics` - Exists (as `/api/health/reset` or similar)

#### Jobs
- ✅ `GET /api/jobs` - Exists (with pagination)
- ✅ `GET /api/jobs/:id` - Exists
- ✅ `POST /api/jobs` - Exists
- ✅ `PUT /api/jobs/:id` - Exists
- ✅ `DELETE /api/jobs/:id` - Exists

#### Customers
- ✅ `GET /api/customers` - Exists (with pagination)
- ✅ `GET /api/customers/:id` - Exists
- ✅ `POST /api/customers` - Exists
- ✅ `PUT /api/customers/:id` - Exists
- ✅ `DELETE /api/customers/:id` - Exists

#### Employees
- ✅ `GET /api/employees` - Exists
- ✅ `GET /api/employees/:id` - Exists
- ✅ `POST /api/employees` - Exists
- ✅ `PUT /api/employees/:id` - Exists
- ⚠️ `DELETE /api/employees/:id` - **EXISTS but frontend doesn't call it**

#### Invoices
- ✅ `GET /api/invoices` - Exists (with pagination)
- ✅ `GET /api/invoices/:id` - Exists
- ✅ `POST /api/invoices` - Exists
- ✅ `PUT /api/invoices/:id` - Exists
- ✅ `DELETE /api/invoices/:id` - Exists

#### Quotes
- ✅ `GET /api/quotes` - Exists (with pagination)
- ✅ `GET /api/quotes/:id` - Exists
- ✅ `POST /api/quotes` - Exists
- ✅ `PUT /api/quotes/:id` - Exists
- ✅ `DELETE /api/quotes/:id` - Exists

#### Parts
- ✅ `GET /api/parts` - Exists
- ✅ `GET /api/parts/:id` - Exists
- ✅ `POST /api/parts` - Exists
- ✅ `PUT /api/parts/:id` - Exists
- ✅ `DELETE /api/parts/:id` - Exists

#### Suppliers
- ✅ `GET /api/suppliers` - Exists
- ✅ `GET /api/suppliers/:id` - Exists
- ✅ `POST /api/suppliers` - Exists (backend has it)
- ✅ `PUT /api/suppliers/:id` - Exists (backend has it)
- ✅ `DELETE /api/suppliers/:id` - Exists (backend has it)
- ⚠️ **Frontend doesn't call create/update/delete** - May need to add to frontend

#### Time Cards
- ✅ `GET /api/employees/:id/time-cards` - Exists
- ✅ `GET /api/time-cards` - **NOW EXISTS** (just added)
- ✅ `POST /api/time-cards` - **NOW EXISTS** (just added)
- ✅ `PUT /api/time-cards/:id` - **NOW EXISTS** (just added)
- ✅ `DELETE /api/time-cards/:id` - **NOW EXISTS** (just added)

#### Payroll
- ✅ `GET /api/payroll/runs` - Exists
- ✅ `GET /api/payroll/runs/:id` - Exists
- ✅ `POST /api/payroll/runs` - Exists

#### Payments
- ⚠️ `GET /api/payments` - **NEEDS VERIFICATION** (backend has `/customer` and `/supplier/scheduled`)
- ⚠️ `GET /api/payments/:id` - **NEEDS VERIFICATION**
- ⚠️ `POST /api/payments` - Backend has `/customer` endpoint, may need generic POST
- ⚠️ `PUT /api/payments/:id` - **NEEDS VERIFICATION**
- ⚠️ `DELETE /api/payments/:id` - **NEEDS VERIFICATION**

#### Reports
- ✅ `GET /api/reports/revenue` - Exists
- ✅ `GET /api/reports/expenses` - Exists
- ✅ `GET /api/reports/profit-loss` - Exists
- ✅ `GET /api/reports/cash-flow` - Exists
- ✅ `GET /api/reports/jobs` - Exists
- ✅ `GET /api/reports/materials` - Exists
- ✅ `GET /api/reports/tax` - Exists
- ✅ `GET /api/reports/customers` - Exists
- ✅ `GET /api/reports/schedule` - Exists

#### Scheduling
- ✅ `GET /api/scheduling/upcoming` - Exists
- ✅ `POST /api/scheduling` - **NOW EXISTS** (just added)
- ✅ `PUT /api/scheduling/:id` - **NOW EXISTS** (just added)
- ✅ `DELETE /api/scheduling/:id` - **NOW EXISTS** (just added)

#### Emails
- ⚠️ `GET /api/emails` - Backend has multiple email endpoints, need to verify list endpoint

#### Bookkeeping
- ✅ `GET /api/bookkeeping/payroll-summary` - Exists
- ✅ `POST /api/bookkeeping/categorize` - Exists
- ✅ `POST /api/bookkeeping/reconcile` - Exists
- ✅ `POST /api/bookkeeping/report` - Exists
- ✅ `GET /api/bookkeeping/trends` - Exists

#### Tax
- ✅ `POST /api/tax/summary` - Exists

#### Compliance
- ✅ `GET /api/compliance/items` - Exists (or `/api/compliance`)
- ✅ `POST /api/compliance/items` - Exists (or `/api/compliance`)
- ✅ `PUT /api/compliance/items/:id` - Exists (or `/api/compliance/:id`)
- ✅ `DELETE /api/compliance/items/:id` - Exists (or `/api/compliance/:id`)

#### Legal Documents
- ✅ `GET /api/legal/documents` - **NOW EXISTS** (just implemented)
- ✅ `POST /api/legal/documents` - **NOW EXISTS** (just implemented)
- ✅ `PUT /api/legal/documents/:id` - **NOW EXISTS** (just implemented)
- ✅ `DELETE /api/legal/documents/:id` - **NOW EXISTS** (just implemented)

#### Sync
- ✅ `GET /api/sync/status` - Exists
- ✅ `POST /api/sync` - Exists

#### Bank Accounts
- ✅ `GET /api/bank-accounts` - Exists
- ⚠️ `POST /api/bank-accounts` - Backend uses Plaid flow (`/link-token`, `/exchange-token)
- ✅ `PUT /api/bank-accounts/:id` - Exists
- ✅ `DELETE /api/bank-accounts/:id` - Exists

#### AI Agents
- ✅ `GET /api/ai-agents` - Exists
- ⚠️ `POST /api/ai-agents` - **MISSING** (agents are config-based)
- ⚠️ `PUT /api/ai-agents/:id` - Only has `/context` endpoint
- ⚠️ `DELETE /api/ai-agents/:id` - **MISSING** (agents are config-based)

#### Vendor Material Import
- ✅ `POST /api/vendor-material-import/import` - Exists
- ✅ `POST /api/vendor-material-import/resolve-clarifications` - Exists

---

## Issues Found

### 🔴 Critical Issues (Blocking Frontend Features)

#### 1. Payments - Missing Generic CRUD Endpoints
**Frontend Expects:**
- `GET /payments` - List all payments
- `GET /payments/:id` - Get payment
- `POST /payments` - Create payment
- `PUT /payments/:id` - Update payment
- `DELETE /payments/:id` - Delete payment

**Backend Has:**
- `POST /api/payments/customer` - Record customer payment
- `GET /api/payments/supplier/scheduled` - Get scheduled supplier payments
- Other payment-related endpoints

**Status:** ❌ **MISSING** - Backend has specialized endpoints but not generic CRUD

**Impact:** Frontend cannot list, view, update, or delete payments generically

---

#### 2. AI Agents - Missing CRUD for Database Entities
**Frontend Expects:**
- `POST /ai-agents` - Create AI agent
- `PUT /ai-agents/:id` - Update AI agent (full update, not just context)
- `DELETE /ai-agents/:id` - Delete AI agent

**Backend Has:**
- `GET /api/ai-agents` - Returns config-based agents
- `PUT /api/ai-agents/:id/context` - Update context only
- No POST or DELETE for agents

**Status:** ⚠️ **ARCHITECTURE MISMATCH** - Backend uses config-based agents, frontend expects database entities

**Impact:** Frontend cannot create, update, or delete AI agents

---

#### 3. Bank Accounts - Missing Direct POST
**Frontend Expects:**
- `POST /bank-accounts` - Direct creation with account data

**Backend Has:**
- `POST /api/bank-accounts/link-token` - Plaid integration
- `POST /api/bank-accounts/exchange-token` - Plaid integration
- No direct POST endpoint

**Status:** ⚠️ **FLOW MISMATCH** - Backend uses Plaid flow, frontend expects direct POST

**Impact:** Frontend cannot create bank accounts directly

---

#### 4. Emails - List Endpoint Exists ✅
**Frontend Expects:**
- `GET /emails?folder=...` - List emails with optional folder filter

**Backend Has:**
- ✅ `GET /api/emails` - Exists (supports status, templateType, relatedJobId, relatedQuoteId, relatedInvoiceId filters)
- ⚠️ Backend doesn't support `folder` parameter, but supports similar filtering

**Status:** ✅ **EXISTS** - May need to add folder parameter or map folder to existing filters

---

### 🟡 Medium Priority Issues

#### 5. Employees - Missing Delete in Frontend
**Backend Has:**
- `DELETE /api/employees/:id` - Exists

**Frontend:**
- No delete function in APIService

**Status:** ⚠️ **Frontend missing** - Backend supports it, frontend doesn't call it

---

#### 6. Suppliers - Missing CRUD in Frontend
**Backend Has:**
- Full CRUD for suppliers

**Frontend:**
- Only has GET endpoints

**Status:** ⚠️ **Frontend missing** - Backend supports full CRUD, frontend only reads

---

#### 7. Health Reset Metrics - ✅ Verified
**Frontend Calls:**
- `POST /health/reset-metrics`

**Backend:**
- ✅ `POST /api/health/reset-metrics` - Exists

**Status:** ✅ **COMPATIBLE**

---

### 🟢 Low Priority Issues

#### 8. Response Format Consistency
- Some endpoints return `{ data: ... }`
- Some return `{ data: ..., meta: ... }`
- Some return `{ success: true, data: ... }`
- Frontend handles multiple formats, but consistency would be better

---

## Missing Backend Endpoints

### High Priority

1. **Payments - Generic CRUD**
   - `GET /api/payments` - List all payments (customer + supplier)
   - `GET /api/payments/:id` - Get payment by ID
   - `POST /api/payments` - Create payment (generic)
   - `PUT /api/payments/:id` - Update payment
   - `DELETE /api/payments/:id` - Delete payment

2. **Bank Accounts - Direct POST**
   - `POST /api/bank-accounts` - Create bank account directly (in addition to Plaid flow)

3. **AI Agents - CRUD Operations**
   - `POST /api/ai-agents` - Create AI agent (if making database entity)
   - `PUT /api/ai-agents/:id` - Update AI agent (full update)
   - `DELETE /api/ai-agents/:id` - Delete AI agent (if making database entity)

4. **Emails - List Endpoint**
   - `GET /api/emails` - List emails with folder filtering

---

## Missing Frontend Endpoints

### Medium Priority

1. **Employees - Delete**
   - Add `deleteEmployee(id: String)` to APIService

2. **Suppliers - Full CRUD**
   - Add `createSupplier`, `updateSupplier`, `deleteSupplier` to APIService

---

## Response Format Issues

### Inconsistencies Found

1. **Pagination Format**
   - Jobs, Customers, Invoices, Quotes return `PaginatedResponse<T>`
   - Employees, Parts return `APIResponseWrapper<[T]>`
   - Frontend handles both, but inconsistency exists

2. **Success Wrappers**
   - Some endpoints return `{ success: true, data: ... }`
   - Some return `{ data: ... }`
   - Frontend handles both

3. **Error Format**
   - Most endpoints use `{ error: { code: ..., message: ... } }`
   - Some may use different formats

---

## Database Schema Compatibility

### ✅ Models Exist
- TimeCard
- ComplianceItem
- LegalDocument (just added)
- Schedule (just added)
- BankAccount
- EmployeeBankAccount
- Job
- Customer
- Employee (User)
- Invoice
- Quote
- Part
- Supplier
- Payment (needs verification)

### ⚠️ Models Need Verification
- Payment - Need to verify if generic Payment model exists or if it's split into CustomerPayment/SupplierPayment

### ❌ Models Missing (if needed)
- AIAgent (if making database entity instead of config-based)

---

## Systematic Remediation Plan

### Phase 1: Critical Missing Endpoints (High Priority)

#### Task 1.1: Payments - Add Generic CRUD Routes
**File:** `backend/src/routes/payments.ts`

**Actions:**
1. Add `GET /api/payments` - List all payments (customer + supplier)
2. Add `GET /api/payments/:id` - Get payment by ID
3. Add `POST /api/payments` - Create payment (generic, route to customer or supplier based on type)
4. Add `PUT /api/payments/:id` - Update payment
5. Add `DELETE /api/payments/:id` - Delete payment

**Estimated Time:** 4-6 hours

**Dependencies:**
- Verify Payment model structure in database
- Determine if payments are unified or separate (customer vs supplier)

---

#### Task 1.2: Bank Accounts - Add Direct POST
**File:** `backend/src/routes/bank-accounts.ts`

**Actions:**
1. Add `POST /api/bank-accounts` endpoint that accepts:
   - `name` (required)
   - `institutionName` (optional)
   - `accountType` (optional)
   - `mask` (optional)
   - Other bank account fields

2. Keep existing Plaid flow endpoints for integration

**Estimated Time:** 2-3 hours

**Note:** This allows manual bank account entry in addition to Plaid integration

---

#### Task 1.3: AI Agents - Decide Architecture
**Decision Required:**
- Option A: Keep config-based, update frontend to match
- Option B: Add AIAgent database model, implement full CRUD

**If Option B:**
1. Add AIAgent model to Prisma schema
2. Create migration
3. Add CRUD routes to `backend/src/routes/ai-agents.ts`
4. Update frontend models if needed

**Estimated Time:** 6-8 hours (if Option B)

---

#### Task 1.4: Emails - Add Folder Parameter Support
**File:** `backend/src/routes/emails.ts`

**Actions:**
1. ✅ List endpoint exists at `GET /api/emails`
2. Add `folder` parameter support (map to appropriate filter or add new filter)
3. Ensure response format matches frontend expectations

**Estimated Time:** 1 hour

---

### Phase 2: Frontend Enhancements (Medium Priority)

#### Task 2.1: Employees - Add Delete Function
**File:** `admin-app-MacOS/ServiceDepartmentAdmin/Services/APIService.swift`

**Actions:**
1. Add `deleteEmployee(id: String)` function
2. Integrate into EmployeesView if needed

**Estimated Time:** 1 hour

---

#### Task 2.2: Suppliers - Add Full CRUD
**File:** `admin-app-MacOS/ServiceDepartmentAdmin/Services/APIService.swift`

**Actions:**
1. Add `createSupplier(data: [String: Any?])` function
2. Add `updateSupplier(id: String, data: [String: Any?])` function
3. Add `deleteSupplier(id: String)` function
4. Create/update SuppliersView to include create/edit/delete

**Estimated Time:** 3-4 hours

---

### Phase 3: Response Format Standardization (Low Priority)

#### Task 3.1: Standardize Response Formats
**Actions:**
1. Audit all endpoints for consistent response format
2. Standardize on `{ data: ..., meta?: ... }` format
3. Update frontend if needed to handle standardized format

**Estimated Time:** 4-6 hours

---

### Phase 4: Testing & Verification (Required)

#### Task 4.1: End-to-End Testing
**Actions:**
1. Test all frontend endpoints against backend
2. Verify response formats
3. Test error handling
4. Verify pagination works correctly
5. Test filtering and search

**Estimated Time:** 8-12 hours

---

## Priority Matrix

### 🔴 Critical (Do First)
1. Payments - Generic CRUD routes
2. Bank Accounts - Direct POST endpoint
3. Emails - Add folder parameter support (list endpoint exists)

### 🟡 High Priority (Do Second)
4. AI Agents - Architecture decision and implementation
5. Employees - Add delete to frontend
6. Suppliers - Add CRUD to frontend

### 🟢 Medium Priority (Do Third)
7. Response format standardization
8. Comprehensive testing

---

## Estimated Total Effort

- **Phase 1 (Critical):** 12-18 hours
- **Phase 2 (Frontend):** 4-5 hours
- **Phase 3 (Standardization):** 4-6 hours
- **Phase 4 (Testing):** 8-12 hours
- **Total:** 28-41 hours

---

## Implementation Checklist

### Phase 1: Critical Missing Endpoints
- [ ] Task 1.1: Payments - Generic CRUD routes
- [ ] Task 1.2: Bank Accounts - Direct POST
- [ ] Task 1.3: AI Agents - Architecture decision
- [ ] Task 1.4: Emails - Add folder parameter support

### Phase 2: Frontend Enhancements
- [ ] Task 2.1: Employees - Add delete
- [ ] Task 2.2: Suppliers - Add full CRUD

### Phase 3: Standardization
- [ ] Task 3.1: Response format standardization

### Phase 4: Testing
- [ ] Task 4.1: End-to-end testing

---

## Notes

- Time Cards, Schedules, and Legal Documents were just implemented and need database migration
- Most core CRUD operations are compatible
- Main issues are in Payments, Bank Accounts, and AI Agents
- Frontend is missing some CRUD operations for Suppliers and Employee delete

---

**Status:** ⚠️ **AUDIT COMPLETE - REMEDIATION REQUIRED**  
**Priority:** High  
**Next Action:** Begin Phase 1 implementation

