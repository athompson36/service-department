# Backend Compatibility Report

## Date: January 2025

## Overview

This report analyzes the compatibility between the admin-app-MacOS frontend API calls and the backend API endpoints to identify any missing or mismatched functionality.

---

## Frontend API Methods Analysis

### Time Cards
**Frontend Calls:**
- `GET /time-cards?startDate=...&endDate=...`
- `GET /employees/:id/time-cards?startDate=...&endDate=...`
- `POST /time-cards` (create)
- `PUT /time-cards/:id` (update)
- `DELETE /time-cards/:id` (delete)

**Backend Status:**
- ✅ `GET /api/employees/:id/time-cards` - Exists (clock-in/clock-out based)
- ⚠️ `POST /api/time-cards` - **MISSING** (frontend expects direct create)
- ⚠️ `PUT /api/time-cards/:id` - **MISSING** (frontend expects direct update)
- ⚠️ `DELETE /api/time-cards/:id` - **MISSING** (frontend expects direct delete)

**Database Model:** ✅ TimeCard model exists in Prisma schema

**Recommendation:** Add direct CRUD endpoints for time cards at `/api/time-cards`

---

### Schedules
**Frontend Calls:**
- `GET /schedules?date=...`
- `POST /schedules` (create)
- `PUT /schedules/:id` (update)
- `DELETE /schedules/:id` (delete)

**Backend Status:**
- ✅ `POST /api/jobs/:id/schedule` - Exists (schedules a job)
- ⚠️ `GET /api/schedules` - **MISSING** (frontend expects Schedule entity)
- ⚠️ `POST /api/schedules` - **MISSING** (frontend expects Schedule entity)
- ⚠️ `PUT /api/schedules/:id` - **MISSING** (frontend expects Schedule entity)
- ⚠️ `DELETE /api/schedules/:id` - **MISSING** (frontend expects Schedule entity)

**Database Model:** ❌ No Schedule model in Prisma schema

**Recommendation:** 
1. Add Schedule model to Prisma schema
2. Create migration
3. Add CRUD routes at `/api/schedules`

---

### Compliance Items
**Frontend Calls:**
- `GET /compliance`
- `POST /compliance` (create)
- `PUT /compliance/:id` (update)
- `DELETE /compliance/:id` (delete)

**Backend Status:**
- ✅ `GET /api/compliance` - Exists
- ✅ `POST /api/compliance` - Exists
- ✅ `PUT /api/compliance/:id` - Exists
- ✅ `DELETE /api/compliance/:id` - Exists

**Database Model:** ✅ ComplianceItem model exists

**Status:** ✅ **FULLY COMPATIBLE**

---

### Legal Documents
**Frontend Calls:**
- `GET /legal-documents`
- `POST /legal-documents` (create)
- `PUT /legal-documents/:id` (update)
- `DELETE /legal-documents/:id` (delete)

**Backend Status:**
- ⚠️ `GET /api/legal/documents` - Exists but returns empty array (TODO)
- ⚠️ `POST /api/legal/documents` - Returns 501 NOT_IMPLEMENTED
- ⚠️ `PUT /api/legal/documents/:id` - **MISSING**
- ⚠️ `DELETE /api/legal/documents/:id` - **MISSING**

**Database Model:** ❌ No LegalDocument model in Prisma schema

**Recommendation:**
1. Add LegalDocument model to Prisma schema
2. Create migration
3. Implement CRUD routes at `/api/legal/documents`

---

### Bank Accounts
**Frontend Calls:**
- `GET /bank-accounts`
- `POST /bank-accounts` (create)
- `PUT /bank-accounts/:id` (update)
- `DELETE /bank-accounts/:id` (delete)

**Backend Status:**
- ✅ `GET /api/bank-accounts` - Exists
- ✅ `POST /api/bank-accounts` - Exists (via Plaid link-token/exchange-token)
- ✅ `PUT /api/bank-accounts/:id` - Exists
- ✅ `DELETE /api/bank-accounts/:id` - Exists

**Database Model:** ✅ BankAccount model exists

**Status:** ✅ **FULLY COMPATIBLE** (Note: Uses Plaid integration for creation)

---

### Employee Bank Accounts
**Frontend Calls:**
- `GET /employee-bank-accounts`
- `POST /employee-bank-accounts` (create)
- `PUT /employee-bank-accounts/:id` (update)
- `DELETE /employee-bank-accounts/:id` (delete)

**Backend Status:**
- ✅ `GET /api/employee-bank-accounts` - Exists
- ✅ `POST /api/employee-bank-accounts` - Exists
- ✅ `PUT /api/employee-bank-accounts/:id` - Exists
- ✅ `DELETE /api/employee-bank-accounts/:id` - Exists

**Database Model:** ✅ EmployeeBankAccount model exists

**Status:** ✅ **FULLY COMPATIBLE**

---

### AI Agents
**Frontend Calls:**
- `GET /ai-agents`
- `POST /ai-agents` (create)
- `PUT /ai-agents/:id` (update)
- `DELETE /ai-agents/:id` (delete)

**Backend Status:**
- ✅ `GET /api/ai-agents` - Exists (returns config-based agents)
- ⚠️ `POST /api/ai-agents` - **MISSING** (agents are config-based, not database entities)
- ⚠️ `PUT /api/ai-agents/:id` - Exists (only for context, not agent itself)
- ⚠️ `DELETE /api/ai-agents/:id` - **MISSING** (agents are config-based)

**Database Model:** ❌ No AIAgent model in Prisma schema (agents are config-based)

**Recommendation:**
1. Decide if AI agents should be database entities or remain config-based
2. If database entities: Add AIAgent model and CRUD routes
3. If config-based: Update frontend to match backend pattern

---

## Summary

### ✅ Fully Compatible (3/6)
- Compliance Items
- Bank Accounts
- Employee Bank Accounts

### ⚠️ Partially Compatible (2/6)
- Time Cards (GET exists, but POST/PUT/DELETE missing)
- AI Agents (GET exists, but POST/DELETE missing - config-based)

### ❌ Not Compatible (1/6)
- Schedules (No Schedule entity/model)
- Legal Documents (Not implemented, returns 501)

---

## Required Backend Changes

### High Priority

1. **Time Cards - Add Direct CRUD Endpoints**
   ```typescript
   POST /api/time-cards
   PUT /api/time-cards/:id
   DELETE /api/time-cards/:id
   ```

2. **Schedules - Add Entity and CRUD**
   - Add Schedule model to Prisma schema
   - Create migration
   - Add CRUD routes at `/api/schedules`

3. **Legal Documents - Implement CRUD**
   - Add LegalDocument model to Prisma schema
   - Create migration
   - Implement CRUD routes at `/api/legal/documents`

### Medium Priority

4. **AI Agents - Decide Architecture**
   - Option A: Keep config-based, update frontend
   - Option B: Add AIAgent model, implement CRUD

---

## Database Schema Status

### Existing Models ✅
- TimeCard
- ComplianceItem
- BankAccount
- EmployeeBankAccount

### Missing Models ❌
- Schedule
- LegalDocument
- AIAgent (if making it database entity)

---

## Next Steps

1. **Verify Backend Routes Match Frontend Expectations**
   - Check endpoint paths
   - Check request/response formats
   - Check authentication requirements

2. **Add Missing Backend Endpoints**
   - Time cards direct CRUD
   - Schedule entity and CRUD
   - Legal document entity and CRUD
   - AI agent CRUD (if making database entity)

3. **Update Database Schema**
   - Add Schedule model
   - Add LegalDocument model
   - Add AIAgent model (if needed)
   - Run migrations

4. **Test Integration**
   - Test all CRUD operations
   - Verify error handling
   - Check response formats

---

**Status:** ⚠️ **BACKEND UPDATES REQUIRED**  
**Priority:** High  
**Estimated Effort:** 8-16 hours

