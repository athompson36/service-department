# Endpoint Response Format Compatibility Report
**Date:** December 20, 2025  
**Platform:** macOS/iOS Xcode App

## Summary

This report verifies that all backend API endpoint response formats are compatible with the macOS/iOS app's decoding expectations.

---

## ✅ Verified Compatible Endpoints

### Paginated Endpoints (Return `{ data: [...], meta: {...} }`)

| Endpoint | Backend Format | iOS Handler | Status |
|----------|---------------|------------|--------|
| `GET /api/v1/jobs` | `createPaginatedResponse()` | `PaginatedResponse<Job>` | ✅ Compatible |
| `GET /api/v1/customers` | `createPaginatedResponse()` | `PaginatedResponse<Customer>` | ✅ Compatible |
| `GET /api/v1/invoices` | `createPaginatedResponse()` | `PaginatedResponse<Invoice>` | ✅ Compatible |
| `GET /api/v1/quotes` | `createPaginatedResponse()` | `PaginatedResponse<Quote>` | ✅ Compatible |

**Backend Implementation:**
```typescript
res.json(createPaginatedResponse(items, page, pageSize, total));
// Returns: { data: [...], meta: { page, pageSize, total, totalPages, hasNext, hasPrev } }
```

**iOS Implementation:**
```swift
let response: PaginatedResponse<T> = try await request(...)
return response.data  // Extracts the array from data field
```

---

### Wrapped Endpoints (Return `{ data: [...] }` or `{ data: {...} }`)

| Endpoint | Backend Format | iOS Handler | Status |
|----------|---------------|------------|--------|
| `GET /api/v1/employees` | `res.json({ data: employees })` | `APIResponseWrapper<[Employee]>` | ✅ Compatible |
| `GET /api/v1/ai-agents` | `res.json({ data: agents })` | Direct `[AIAgent]` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/parts` | `res.json({ data: parts })` | Direct `[Part]` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/payments` | `res.json({ data: ... })` | Direct `[Payment]` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/compliance/items` | `res.json({ data: items })` | Direct `[ComplianceItem]` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/legal/documents` | `res.json({ data: ... })` | Direct `[LegalDocument]` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/bank-accounts` | `res.json({ data: accounts })` | Direct `[BankAccount]` | ⚠️ **NEEDS FIX** |

**Backend Implementation:**
```typescript
res.json({ data: items });
// Returns: { data: [...] } or { data: {...} }
```

**Current iOS Implementation (Incorrect):**
```swift
func getAIAgents() async throws -> [AIAgent] {
    return try await request(endpoint: "/ai-agents", method: "GET")
    // ❌ This tries to decode [AIAgent] directly, but backend returns { data: [AIAgent] }
}
```

**Required iOS Fix:**
```swift
func getAIAgents() async throws -> [AIAgent] {
    let response: APIResponseWrapper<[AIAgent]> = try await request(endpoint: "/ai-agents", method: "GET")
    return response.data
}
```

---

### Single Resource Endpoints (Return `{ data: {...} }`)

| Endpoint | Backend Format | iOS Handler | Status |
|----------|---------------|------------|--------|
| `GET /api/v1/jobs/:id` | `res.json({ data: job })` | Direct `Job` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/customers/:id` | `res.json({ data: customer })` | Direct `Customer` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/employees/:id` | `res.json({ data: employee })` | Direct `Employee` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/quotes/:id` | `res.json({ data: quote })` | Direct `Quote` | ⚠️ **NEEDS FIX** |
| `GET /api/v1/parts/:id` | `res.json({ data: part })` | Direct `Part` | ⚠️ **NEEDS FIX** |

**Backend Implementation:**
```typescript
res.json({ data: resource });
// Returns: { data: {...} }
```

**Current iOS Implementation (Incorrect):**
```swift
func getJob(id: String) async throws -> Job {
    return try await request(endpoint: "/jobs/\(id)", method: "GET")
    // ❌ This tries to decode Job directly, but backend returns { data: Job }
}
```

**Required iOS Fix:**
```swift
func getJob(id: String) async throws -> Job {
    let response: APIResponseWrapper<Job> = try await request(endpoint: "/jobs/\(id)", method: "GET")
    return response.data
}
```

---

### Health Endpoints

| Endpoint | Backend Format | iOS Handler | Status |
|----------|---------------|------------|--------|
| `GET /api/health` | Direct `{ status, database, timestamp }` | `HealthResponse` | ✅ Compatible |
| `GET /api/v1/health/system` | `res.json({ data: SystemHealth })` | `APIResponseWrapper<SystemHealth>` | ✅ Compatible |
| `GET /api/v1/health/endpoints` | `res.json({ data: [...], summary: {...} })` | `APIResponseWrapper<EndpointHealthResponse>` | ✅ Compatible |

---

## ❌ Endpoints That Need Fixes

### 1. List Endpoints Returning `{ data: [...] }` (7 endpoints)

These endpoints return wrapped arrays but iOS tries to decode them directly:

- `getAIAgents()` - `/api/v1/ai-agents`
- `getParts()` - `/api/v1/parts`
- `getPayments()` - `/api/v1/payments`
- `getComplianceItems()` - `/api/v1/compliance/items`
- `getLegalDocuments()` - `/api/v1/legal/documents`
- `getBankAccounts()` - `/api/v1/bank-accounts`

**Fix Required:**
```swift
// Change from:
func getAIAgents() async throws -> [AIAgent] {
    return try await request(endpoint: "/ai-agents", method: "GET")
}

// To:
func getAIAgents() async throws -> [AIAgent] {
    let response: APIResponseWrapper<[AIAgent]> = try await request(endpoint: "/ai-agents", method: "GET")
    return response.data
}
```

### 2. Single Resource Endpoints Returning `{ data: {...} }` (5+ endpoints)

These endpoints return wrapped objects but iOS tries to decode them directly:

- `getJob(id:)` - `/api/v1/jobs/:id`
- `getCustomer(id:)` - `/api/v1/customers/:id`
- `getEmployee(id:)` - `/api/v1/employees/:id`
- `getQuote(id:)` - `/api/v1/quotes/:id`
- `getPart(id:)` - `/api/v1/parts/:id`

**Fix Required:**
```swift
// Change from:
func getJob(id: String) async throws -> Job {
    return try await request(endpoint: "/jobs/\(id)", method: "GET")
}

// To:
func getJob(id: String) async throws -> Job {
    let response: APIResponseWrapper<Job> = try await request(endpoint: "/jobs/\(id)", method: "GET")
    return response.data
}
```

---

## Response Format Patterns

### Pattern 1: Paginated List
```json
{
  "data": [...],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```
**Used by:** jobs, customers, invoices, quotes  
**iOS Handler:** `PaginatedResponse<T>`

### Pattern 2: Wrapped Array
```json
{
  "data": [...]
}
```
**Used by:** employees, ai-agents, parts, payments, compliance, legal, bank-accounts  
**iOS Handler:** `APIResponseWrapper<[T]>`

### Pattern 3: Wrapped Object
```json
{
  "data": {...}
}
```
**Used by:** Single resource endpoints (GET /:id)  
**iOS Handler:** `APIResponseWrapper<T>`

### Pattern 4: Direct Object
```json
{
  "status": "ok",
  "database": "healthy",
  "timestamp": "..."
}
```
**Used by:** `/api/health` (public endpoint)  
**iOS Handler:** Direct `T` decoding

---

## Action Items

### High Priority (Will cause decode errors)
1. ✅ Fix `getAIAgents()` - Wrap in `APIResponseWrapper<[AIAgent]>`
2. ✅ Fix `getParts()` - Wrap in `APIResponseWrapper<[Part]>`
3. ✅ Fix `getPayments()` - Wrap in `APIResponseWrapper<[Payment]>`
4. ✅ Fix `getComplianceItems()` - Wrap in `APIResponseWrapper<[ComplianceItem]>`
5. ✅ Fix `getLegalDocuments()` - Wrap in `APIResponseWrapper<[LegalDocument]>`
6. ✅ Fix `getBankAccounts()` - Wrap in `APIResponseWrapper<[BankAccount]>`
7. ✅ Fix all single resource GET endpoints - Wrap in `APIResponseWrapper<T>`

### Medium Priority (May work but inconsistent)
- Review all POST/PUT endpoints to ensure consistent response format
- Verify error response formats match iOS expectations

---

## Testing Checklist

After applying fixes, test:
- [ ] Jobs list loads correctly
- [ ] Customers list loads correctly
- [ ] Employees list loads correctly
- [ ] Invoices list loads correctly
- [ ] Quotes list loads correctly
- [ ] AI Agents list loads correctly
- [ ] Parts list loads correctly
- [ ] Payments list loads correctly
- [ ] Compliance items load correctly
- [ ] Legal documents load correctly
- [ ] Bank accounts load correctly
- [ ] Single resource endpoints (GET /:id) work correctly
- [ ] Health monitor works correctly

---

## Notes

- The generic `request<T>()` function already handles both `APIResponseWrapper<T>` and direct `T` decoding, so the fixes are straightforward
- All paginated endpoints are already correctly implemented
- The main issue is that some endpoints return `{ data: ... }` but iOS tries to decode directly


