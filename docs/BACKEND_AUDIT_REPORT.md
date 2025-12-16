# Backend Server Comprehensive Audit Report

**Generated:** 12/15/2025, 5:34:13 PM

## Executive Summary

- **Total Checks:** 303
- **✅ Passed:** 7
- **❌ Failed:** 2
- **⚠️ Warnings:** 286
- **ℹ️ Info:** 8

## Overall Health: ⚠️ Needs Attention

## Server Processes

- **Node.js Processes:** 17
- **Port 4000 In Use:** ❌ No
- **Docker Running:** ❌ No

### Issues:
- Port 4000 not in use

## Database Audit

- **Connection:** ✅ Connected
- **Schema Sync:** ⚠️ Mismatch
- **Read Test:** ❌ Failed
- **Write Test:** ❌ Failed
- **Models/Tables:** 0
- **Migrations:** 9

### Issues:
- Read test failed: 
Invalid `prisma.customer.count()` invocation in
/Users/andrew/Documents/fs-tech/the-service-department-app/backend/scripts/backend-audit.ts:275:51

  272 
  273 // Test read operation
  274 try {
→ 275   const customerCount = await prisma.customer.count(
Database `andrew` does not exist on the database server
- Write test failed: Database `andrew` does not exist on the database server
- Schema check failed: 
Invalid `prisma.$queryRaw()` invocation:


Raw query failed. Code: `3D000`. Message: `database "andrew" does not exist`

## Middleware Audit

- **Authentication:** ✅ Found
- **Rate Limiting:** ✅ Found
- **Logging:** ✅ Found
- **Health Monitoring:** ✅ Found
- **Mobile Optimization:** ✅ Found

## Endpoints Audit

**Total Endpoints:** 233

| Method | Path | Auth | Rate Limit | Error Handling |
|--------|------|------|------------|----------------|
| GET | /api/v1/ai-agents | ✅ | ❌ | ❌ |
| GET | /api/v1/ai-agents/:id | ✅ | ❌ | ❌ |
| PUT | /api/v1/ai-agents/:id/context | ✅ | ❌ | ❌ |
| GET | /api/v1/ai-agents/:id/status | ✅ | ❌ | ❌ |
| POST | /api/v1/ai-agents/:id/test | ✅ | ❌ | ❌ |
| POST | /api/v1/ai-agents/:id/test/stream | ✅ | ❌ | ❌ |
| POST | /api/v1/api-keys | ✅ | ✅ | ❌ |
| GET | /api/v1/api-keys | ✅ | ✅ | ❌ |
| GET | /api/v1/api-keys/:id | ✅ | ✅ | ❌ |
| PUT | /api/v1/api-keys/:id | ✅ | ✅ | ❌ |
| DELETE | /api/v1/api-keys/:id | ✅ | ✅ | ❌ |
| POST | /api/v1/bank-accounts/link-token | ❌ | ❌ | ❌ |
| POST | /api/v1/bank-accounts/exchange-token | ❌ | ❌ | ❌ |
| GET | /api/v1/bank-accounts | ❌ | ❌ | ❌ |
| GET | /api/v1/bank-accounts/:id | ❌ | ❌ | ❌ |
| POST | /api/v1/bank-accounts/:id/sync | ❌ | ❌ | ✅ |
| GET | /api/v1/bank-accounts/:id/transactions | ❌ | ❌ | ❌ |
| GET | /api/v1/bank-accounts/:id/transactions/:transactionId/matches | ❌ | ❌ | ❌ |
| POST | /api/v1/bank-accounts/:id/transactions/:transactionId/match | ❌ | ❌ | ❌ |
| POST | /api/v1/bank-accounts/:id/transactions/:transactionId/unmatch | ❌ | ❌ | ✅ |
| POST | /api/v1/bank-accounts/:id/batch-match | ❌ | ❌ | ❌ |
| PUT | /api/v1/bank-accounts/:id | ❌ | ❌ | ❌ |
| DELETE | /api/v1/bank-accounts/:id | ❌ | ❌ | ❌ |
| GET | /api/v1/billing-profiles/billing-profiles | ❌ | ❌ | ❌ |
| GET | /api/v1/billing-profiles/customers/:customerId/billing-profiles | ❌ | ❌ | ❌ |
| GET | /api/v1/billing-profiles/billing-profiles/:id | ❌ | ❌ | ❌ |
| POST | /api/v1/billing-profiles/customers/:customerId/billing-profiles | ❌ | ❌ | ❌ |
| PUT | /api/v1/billing-profiles/billing-profiles/:id | ❌ | ❌ | ❌ |
| DELETE | /api/v1/billing-profiles/billing-profiles/:id | ❌ | ❌ | ❌ |
| POST | /api/v1/bookkeeping/categorize | ✅ | ❌ | ❌ |
| POST | /api/v1/bookkeeping/reconcile | ✅ | ❌ | ❌ |
| POST | /api/v1/bookkeeping/report | ✅ | ❌ | ❌ |
| GET | /api/v1/bookkeeping/trends | ✅ | ❌ | ✅ |
| GET | /api/v1/calendar/events | ❌ | ❌ | ❌ |
| GET | /api/v1/calendar/day | ❌ | ❌ | ❌ |
| GET | /api/v1/calendar/week | ❌ | ❌ | ❌ |
| GET | /api/v1/calendar/month | ❌ | ❌ | ❌ |
| GET | /api/v1/calendar/available-slots | ❌ | ❌ | ❌ |
| GET | /api/v1/calendar/stats | ❌ | ❌ | ❌ |
| POST | /api/v1/compliance-scanner/scan | ✅ | ❌ | ❌ |
| GET | /api/v1/compliance-scanner/status | ✅ | ❌ | ✅ |
| GET | /api/v1/compliance-scanner/missing-requirements | ✅ | ❌ | ❌ |
| GET | /api/v1/compliance | ❌ | ❌ | ❌ |
| GET | /api/v1/compliance/upcoming | ❌ | ❌ | ✅ |
| GET | /api/v1/compliance/reminders | ❌ | ❌ | ✅ |
| GET | /api/v1/compliance/types | ❌ | ❌ | ❌ |
| GET | /api/v1/compliance/type/:type | ❌ | ❌ | ✅ |
| GET | /api/v1/compliance/:id | ❌ | ❌ | ❌ |
| POST | /api/v1/compliance | ❌ | ❌ | ❌ |
| PUT | /api/v1/compliance/:id | ❌ | ❌ | ❌ |

*... and 183 more endpoints*

## Detailed Results

### Processes

ℹ️ Found 17 Node.js processes running
⚠️ Port 4000 is not in use (server may not be running)
ℹ️ Docker containers not found (may be running outside Docker)

### Endpoints

ℹ️ Found 33 route files
⚠️ Route PUT /api/v1/ai-agents/:id/context may be missing error handling
⚠️ Route POST /api/v1/ai-agents/:id/test may be missing error handling
⚠️ Route POST /api/v1/ai-agents/:id/test/stream may be missing error handling
⚠️ Route POST /api/v1/api-keys may be missing error handling
⚠️ Route PUT /api/v1/api-keys/:id may be missing error handling
⚠️ Route DELETE /api/v1/api-keys/:id may be missing error handling
⚠️ Route POST /api/v1/bank-accounts/link-token may not have authentication
⚠️ Route POST /api/v1/bank-accounts/link-token may be missing error handling
⚠️ Route POST /api/v1/bank-accounts/exchange-token may not have authentication
⚠️ Route POST /api/v1/bank-accounts/exchange-token may be missing error handling
⚠️ Route GET /api/v1/bank-accounts may not have authentication
⚠️ Route GET /api/v1/bank-accounts/:id may not have authentication
⚠️ Route POST /api/v1/bank-accounts/:id/sync may not have authentication
⚠️ Route GET /api/v1/bank-accounts/:id/transactions may not have authentication
⚠️ Route GET /api/v1/bank-accounts/:id/transactions/:transactionId/matches may not have authentication
⚠️ Route POST /api/v1/bank-accounts/:id/transactions/:transactionId/match may not have authentication
⚠️ Route POST /api/v1/bank-accounts/:id/transactions/:transactionId/match may be missing error handling
⚠️ Route POST /api/v1/bank-accounts/:id/transactions/:transactionId/unmatch may not have authentication
⚠️ Route POST /api/v1/bank-accounts/:id/batch-match may not have authentication
⚠️ Route POST /api/v1/bank-accounts/:id/batch-match may be missing error handling
⚠️ Route PUT /api/v1/bank-accounts/:id may not have authentication
⚠️ Route PUT /api/v1/bank-accounts/:id may be missing error handling
⚠️ Route DELETE /api/v1/bank-accounts/:id may not have authentication
⚠️ Route DELETE /api/v1/bank-accounts/:id may be missing error handling
⚠️ Route GET /api/v1/billing-profiles/billing-profiles may not have authentication
⚠️ Route GET /api/v1/billing-profiles/customers/:customerId/billing-profiles may not have authentication
⚠️ Route GET /api/v1/billing-profiles/billing-profiles/:id may not have authentication
⚠️ Route POST /api/v1/billing-profiles/customers/:customerId/billing-profiles may not have authentication
⚠️ Route POST /api/v1/billing-profiles/customers/:customerId/billing-profiles may be missing error handling
⚠️ Route PUT /api/v1/billing-profiles/billing-profiles/:id may not have authentication
⚠️ Route PUT /api/v1/billing-profiles/billing-profiles/:id may be missing error handling
⚠️ Route DELETE /api/v1/billing-profiles/billing-profiles/:id may not have authentication
⚠️ Route DELETE /api/v1/billing-profiles/billing-profiles/:id may be missing error handling
⚠️ Route POST /api/v1/bookkeeping/categorize may be missing error handling
⚠️ Route POST /api/v1/bookkeeping/reconcile may be missing error handling
⚠️ Route POST /api/v1/bookkeeping/report may be missing error handling
⚠️ Route GET /api/v1/calendar/events may not have authentication
⚠️ Route GET /api/v1/calendar/day may not have authentication
⚠️ Route GET /api/v1/calendar/week may not have authentication
⚠️ Route GET /api/v1/calendar/month may not have authentication
⚠️ Route GET /api/v1/calendar/available-slots may not have authentication
⚠️ Route GET /api/v1/calendar/stats may not have authentication
⚠️ Route POST /api/v1/compliance-scanner/scan may be missing error handling
⚠️ Route GET /api/v1/compliance may not have authentication
⚠️ Route GET /api/v1/compliance/upcoming may not have authentication
⚠️ Route GET /api/v1/compliance/reminders may not have authentication
⚠️ Route GET /api/v1/compliance/types may not have authentication
⚠️ Route GET /api/v1/compliance/type/:type may not have authentication
⚠️ Route GET /api/v1/compliance/:id may not have authentication
⚠️ Route POST /api/v1/compliance may not have authentication
⚠️ Route POST /api/v1/compliance may be missing error handling
⚠️ Route PUT /api/v1/compliance/:id may not have authentication
⚠️ Route PUT /api/v1/compliance/:id may be missing error handling
⚠️ Route DELETE /api/v1/compliance/:id may not have authentication
⚠️ Route DELETE /api/v1/compliance/:id may be missing error handling
⚠️ Route POST /api/v1/compliance/:id/attachments may not have authentication
⚠️ Route POST /api/v1/compliance/:id/attachments may be missing error handling
⚠️ Route DELETE /api/v1/compliance/:id/attachments/:attachmentId may not have authentication
⚠️ Route POST /api/v1/cost-savings may be missing error handling
⚠️ Route PUT /api/v1/cost-savings/:id may be missing error handling
⚠️ Route DELETE /api/v1/cost-savings/:id may be missing error handling
⚠️ Route GET /api/v1/customers may not have authentication
⚠️ Route GET /api/v1/customers/:id may not have authentication
⚠️ Route POST /api/v1/customers may not have authentication
⚠️ Route POST /api/v1/customers may be missing error handling
⚠️ Route PUT /api/v1/customers/:id may not have authentication
⚠️ Route PUT /api/v1/customers/:id may be missing error handling
⚠️ Route DELETE /api/v1/customers/:id may not have authentication
⚠️ Route DELETE /api/v1/customers/:id may be missing error handling
⚠️ Route POST /api/v1/emails/configure may not have authentication
⚠️ Route POST /api/v1/emails/configure may be missing error handling
⚠️ Route GET /api/v1/emails/status may not have authentication
⚠️ Route POST /api/v1/emails/draft may not have authentication
⚠️ Route POST /api/v1/emails/draft may be missing error handling
⚠️ Route POST /api/v1/emails/draft/quote/:quoteId may not have authentication
⚠️ Route POST /api/v1/emails/draft/quote/:quoteId may be missing error handling
⚠️ Route POST /api/v1/emails/draft/invoice/:invoiceId may not have authentication
⚠️ Route POST /api/v1/emails/draft/invoice/:invoiceId may be missing error handling
⚠️ Route POST /api/v1/emails/draft/ai may not have authentication
⚠️ Route POST /api/v1/emails/draft/ai may be missing error handling
⚠️ Route POST /api/v1/emails/:id/approve may not have authentication
⚠️ Route POST /api/v1/emails/:id/approve may be missing error handling
⚠️ Route POST /api/v1/emails/:id/send may not have authentication
⚠️ Route POST /api/v1/emails/:id/send may be missing error handling
⚠️ Route GET /api/v1/emails may not have authentication
⚠️ Route GET /api/v1/emails/:id may not have authentication
⚠️ Route PUT /api/v1/emails/:id may not have authentication
⚠️ Route PUT /api/v1/emails/:id may be missing error handling
⚠️ Route DELETE /api/v1/emails/:id may not have authentication
⚠️ Route DELETE /api/v1/emails/:id may be missing error handling
⚠️ Route POST /api/v1/emails/:id/improve may not have authentication
⚠️ Route POST /api/v1/emails/:id/improve may be missing error handling
⚠️ Route GET /api/v1/employees may not have authentication
⚠️ Route GET /api/v1/employees/:id may not have authentication
⚠️ Route POST /api/v1/employees may not have authentication
⚠️ Route POST /api/v1/employees may be missing error handling
⚠️ Route PUT /api/v1/employees/:id may not have authentication
⚠️ Route PUT /api/v1/employees/:id may be missing error handling
⚠️ Route DELETE /api/v1/employees/:id may not have authentication
⚠️ Route DELETE /api/v1/employees/:id may be missing error handling
⚠️ Route GET /api/v1/employees/:id/licenses may not have authentication
⚠️ Route POST /api/v1/employees/:id/licenses may not have authentication
⚠️ Route POST /api/v1/employees/:id/licenses may be missing error handling
⚠️ Route PUT /api/v1/employees/:id/licenses/:licenseId may not have authentication
⚠️ Route PUT /api/v1/employees/:id/licenses/:licenseId may be missing error handling
⚠️ Route DELETE /api/v1/employees/:id/licenses/:licenseId may not have authentication
⚠️ Route GET /api/v1/employees/:id/time-cards may not have authentication
⚠️ Route POST /api/v1/employees/:id/time-cards/clock-in may not have authentication
⚠️ Route POST /api/v1/employees/:id/time-cards/clock-in may be missing error handling
⚠️ Route POST /api/v1/employees/:id/time-cards/:timeCardId/clock-out may not have authentication
⚠️ Route POST /api/v1/employees/:id/time-cards/:timeCardId/clock-out may be missing error handling
⚠️ Route PUT /api/v1/employees/:id/time-cards/:timeCardId/approve may not have authentication
⚠️ Route PUT /api/v1/employees/:id/time-cards/:timeCardId/approve may be missing error handling
⚠️ Route GET /api/v1/employees/:id/job-assignments may not have authentication
⚠️ Route POST /api/v1/employees/:id/job-assignments may not have authentication
⚠️ Route POST /api/v1/employees/:id/job-assignments may be missing error handling
⚠️ Route DELETE /api/v1/employees/:id/job-assignments/:assignmentId may not have authentication
⚠️ Route DELETE /api/v1/files/:id may be missing error handling
⚠️ Route POST /api/v1/google/initialize may be missing error handling
⚠️ Route POST /api/v1/google/tokens may be missing error handling
⚠️ Route POST /api/v1/google/test/calendar may be missing error handling
⚠️ Route POST /api/v1/google/test/email may be missing error handling
⚠️ Route POST /api/v1/intake/job may not have authentication
⚠️ Route POST /api/v1/intake/job may be missing error handling
⚠️ Route POST /api/v1/intake/generate-link may not have authentication
⚠️ Route POST /api/v1/intake/generate-link may be missing error handling
⚠️ Route GET /api/v1/intake/sms-status may not have authentication
⚠️ Route POST /api/v1/intake/send-sms may not have authentication
⚠️ Route POST /api/v1/intake/send-sms may be missing error handling
⚠️ Route GET /api/v1/invoices may not have authentication
⚠️ Route GET /api/v1/invoices/:id may not have authentication
⚠️ Route POST /api/v1/invoices/jobs/:id/generate-invoice may not have authentication
⚠️ Route POST /api/v1/invoices/jobs/:id/generate-invoice may be missing error handling
⚠️ Route POST /api/v1/invoices/:id/approve may not have authentication
⚠️ Route POST /api/v1/invoices/:id/approve may be missing error handling
⚠️ Route POST /api/v1/invoices/:id/mark-paid may not have authentication
⚠️ Route POST /api/v1/invoices/:id/mark-paid may be missing error handling
⚠️ Route POST /api/v1/invoices/:id/void may not have authentication
⚠️ Route POST /api/v1/invoices/:id/void may be missing error handling
⚠️ Route PUT /api/v1/invoices/:id may not have authentication
⚠️ Route PUT /api/v1/invoices/:id may be missing error handling
⚠️ Route DELETE /api/v1/invoices/:id may not have authentication
⚠️ Route DELETE /api/v1/invoices/:id may be missing error handling
⚠️ Route GET /api/v1/invoices/:id/document may not have authentication
⚠️ Route GET /api/v1/jobs may not have authentication
⚠️ Route GET /api/v1/jobs/:id may not have authentication
⚠️ Route POST /api/v1/jobs may not have authentication
⚠️ Route POST /api/v1/jobs may be missing error handling
⚠️ Route PUT /api/v1/jobs/:id may not have authentication
⚠️ Route PUT /api/v1/jobs/:id may be missing error handling
⚠️ Route DELETE /api/v1/jobs/:id may not have authentication
⚠️ Route DELETE /api/v1/jobs/:id may be missing error handling
⚠️ Route GET /api/v1/jobs/:id/materials may not have authentication
⚠️ Route POST /api/v1/jobs/:id/materials may not have authentication
⚠️ Route POST /api/v1/jobs/:id/materials may be missing error handling
⚠️ Route POST /api/v1/jobs/interpret may not have authentication
⚠️ Route POST /api/v1/jobs/interpret may be missing error handling
⚠️ Route DELETE /api/v1/jobs/:id/materials/:materialId may not have authentication
⚠️ Route DELETE /api/v1/jobs/:id/materials/:materialId may be missing error handling
⚠️ Route POST /api/v1/legal-aid/review-contract may be missing error handling
⚠️ Route POST /api/v1/legal-aid/answer-question may be missing error handling
⚠️ Route POST /api/v1/legal-aid/identify-risks may be missing error handling
⚠️ Route POST /api/v1/legal-aid/draft-document may be missing error handling
⚠️ Route POST /api/v1/master-ai/chat may be missing error handling
⚠️ Route POST /api/v1/master-ai/chat/stream may be missing error handling
⚠️ Route POST /api/v1/master-ai/execute-command may be missing error handling
⚠️ Route POST /api/v1/master-ai/execute-command/stream may be missing error handling
⚠️ Route GET /api/v1/parts may not have authentication
⚠️ Route GET /api/v1/parts/categories may not have authentication
⚠️ Route GET /api/v1/parts/most-used may not have authentication
⚠️ Route GET /api/v1/parts/:id may not have authentication
⚠️ Route POST /api/v1/parts may not have authentication
⚠️ Route POST /api/v1/parts may be missing error handling
⚠️ Route PUT /api/v1/parts/:id may not have authentication
⚠️ Route PUT /api/v1/parts/:id may be missing error handling
⚠️ Route DELETE /api/v1/parts/:id may not have authentication
⚠️ Route DELETE /api/v1/parts/:id may be missing error handling
⚠️ Route POST /api/v1/payments/customer may not have authentication
⚠️ Route POST /api/v1/payments/customer may be missing error handling
⚠️ Route GET /api/v1/payments/supplier/scheduled may not have authentication
⚠️ Route GET /api/v1/payments/cash-flow may not have authentication
⚠️ Route GET /api/v1/payments/supplier/by-job/:jobId may not have authentication
⚠️ Route POST /api/v1/payments/supplier/:id/unschedule may not have authentication
⚠️ Route POST /api/v1/payments/supplier/:id/unschedule may be missing error handling
⚠️ Route GET /api/v1/purchase-orders may not have authentication
⚠️ Route GET /api/v1/purchase-orders/:id may not have authentication
⚠️ Route POST /api/v1/purchase-orders may not have authentication
⚠️ Route POST /api/v1/purchase-orders may be missing error handling
⚠️ Route POST /api/v1/purchase-orders/:id/issue may not have authentication
⚠️ Route POST /api/v1/purchase-orders/:id/issue may be missing error handling
⚠️ Route POST /api/v1/purchase-orders/:id/receive may not have authentication
⚠️ Route POST /api/v1/purchase-orders/:id/receive may be missing error handling
⚠️ Route POST /api/v1/purchase-orders/:id/cancel may not have authentication
⚠️ Route POST /api/v1/purchase-orders/:id/cancel may be missing error handling
⚠️ Route PUT /api/v1/purchase-orders/:id may not have authentication
⚠️ Route PUT /api/v1/purchase-orders/:id may be missing error handling
⚠️ Route DELETE /api/v1/purchase-orders/:id may not have authentication
⚠️ Route DELETE /api/v1/purchase-orders/:id may be missing error handling
⚠️ Route GET /api/v1/purchase-orders/:id/materials may not have authentication
⚠️ Route POST /api/v1/quickbooks/configure may be missing error handling
⚠️ Route POST /api/v1/quickbooks/invoices/:id/export may be missing error handling
⚠️ Route POST /api/v1/quickbooks/supplier-invoices/:id/export may be missing error handling
⚠️ Route POST /api/v1/quickbooks/invoices/:id/sync-payment may be missing error handling
⚠️ Route POST /api/v1/quickbooks/batch-export may be missing error handling
⚠️ Route POST /api/v1/quickbooks/employees/import may be missing error handling
⚠️ Route GET /api/v1/quotes may not have authentication
⚠️ Route GET /api/v1/quotes/:id may not have authentication
⚠️ Route POST /api/v1/quotes/jobs/:id/generate-quote may not have authentication
⚠️ Route POST /api/v1/quotes/jobs/:id/generate-quote may be missing error handling
⚠️ Route POST /api/v1/quotes/:id/approve may not have authentication
⚠️ Route POST /api/v1/quotes/:id/approve may be missing error handling
⚠️ Route POST /api/v1/quotes/:id/send may not have authentication
⚠️ Route POST /api/v1/quotes/:id/send may be missing error handling
⚠️ Route POST /api/v1/quotes/:id/accept may not have authentication
⚠️ Route POST /api/v1/quotes/:id/accept may be missing error handling
⚠️ Route POST /api/v1/quotes/:id/reject may not have authentication
⚠️ Route POST /api/v1/quotes/:id/reject may be missing error handling
⚠️ Route PUT /api/v1/quotes/:id may not have authentication
⚠️ Route PUT /api/v1/quotes/:id may be missing error handling
⚠️ Route DELETE /api/v1/quotes/:id may not have authentication
⚠️ Route DELETE /api/v1/quotes/:id may be missing error handling
⚠️ Route GET /api/v1/quotes/:id/document may not have authentication
⚠️ Route POST /api/v1/receipts/upload may be missing error handling
⚠️ Route POST /api/v1/receipts/:id/process may be missing error handling
⚠️ Route POST /api/v1/receipts/:id/assign may be missing error handling
⚠️ Route DELETE /api/v1/receipts/:id may be missing error handling
⚠️ Route POST /api/v1/scheduling/jobs/:id/schedule may not have authentication
⚠️ Route POST /api/v1/scheduling/jobs/:id/schedule may be missing error handling
⚠️ Route POST /api/v1/scheduling/jobs/:id/unschedule may not have authentication
⚠️ Route POST /api/v1/scheduling/jobs/:id/unschedule may be missing error handling
⚠️ Route GET /api/v1/scheduling/jobs/:id/conflicts may not have authentication
⚠️ Route GET /api/v1/scheduling/scheduling/upcoming may not have authentication
⚠️ Route POST /api/v1/scheduling/jobs/:id/sync-calendar may not have authentication
⚠️ Route POST /api/v1/scheduling/jobs/:id/sync-calendar may be missing error handling
⚠️ Route GET /api/v1/supplier-invoices may not have authentication
⚠️ Route GET /api/v1/supplier-invoices/:id may not have authentication
⚠️ Route POST /api/v1/supplier-invoices may not have authentication
⚠️ Route POST /api/v1/supplier-invoices may be missing error handling
⚠️ Route POST /api/v1/supplier-invoices/:id/schedule may not have authentication
⚠️ Route POST /api/v1/supplier-invoices/:id/schedule may be missing error handling
⚠️ Route POST /api/v1/supplier-invoices/:id/mark-paid may not have authentication
⚠️ Route POST /api/v1/supplier-invoices/:id/mark-paid may be missing error handling
⚠️ Route PUT /api/v1/supplier-invoices/:id may not have authentication
⚠️ Route PUT /api/v1/supplier-invoices/:id may be missing error handling
⚠️ Route DELETE /api/v1/supplier-invoices/:id may not have authentication
⚠️ Route DELETE /api/v1/supplier-invoices/:id may be missing error handling
⚠️ Route GET /api/v1/supplier-parts may not have authentication
⚠️ Route GET /api/v1/supplier-parts/:id may not have authentication
⚠️ Route POST /api/v1/supplier-parts may not have authentication
⚠️ Route POST /api/v1/supplier-parts may be missing error handling
⚠️ Route PUT /api/v1/supplier-parts/:id may not have authentication
⚠️ Route PUT /api/v1/supplier-parts/:id may be missing error handling
⚠️ Route DELETE /api/v1/supplier-parts/:id may not have authentication
⚠️ Route DELETE /api/v1/supplier-parts/:id may be missing error handling
⚠️ Route GET /api/v1/suppliers may not have authentication
⚠️ Route GET /api/v1/suppliers/:id may not have authentication
⚠️ Route POST /api/v1/suppliers may not have authentication
⚠️ Route POST /api/v1/suppliers may be missing error handling
⚠️ Route PUT /api/v1/suppliers/:id may not have authentication
⚠️ Route PUT /api/v1/suppliers/:id may be missing error handling
⚠️ Route DELETE /api/v1/suppliers/:id may not have authentication
⚠️ Route DELETE /api/v1/suppliers/:id may be missing error handling
⚠️ Route POST /api/v1/tax/calculate-sales-tax may be missing error handling
⚠️ Route POST /api/v1/tax/categorize-expense may be missing error handling
⚠️ Route POST /api/v1/tax/summary may be missing error handling
⚠️ Route POST /api/v1/tax/prepare-document may be missing error handling
⚠️ Route POST /api/v1/transcription/audio may not have authentication
⚠️ Route POST /api/v1/transcription/audio may be missing error handling
⚠️ Route POST /api/v1/transcription/audio/base64 may not have authentication
⚠️ Route POST /api/v1/transcription/audio/base64 may be missing error handling
⚠️ Route POST /api/v1/transcription/ocr may not have authentication
⚠️ Route POST /api/v1/transcription/ocr may be missing error handling
⚠️ Route POST /api/v1/transcription/business-card may not have authentication
⚠️ Route POST /api/v1/transcription/business-card may be missing error handling
⚠️ Route POST /api/v1/transcription/structured may not have authentication
⚠️ Route POST /api/v1/transcription/structured may be missing error handling
⚠️ Route POST /api/v1/transcription/images/analyze may not have authentication
⚠️ Route POST /api/v1/transcription/images/analyze may be missing error handling
⚠️ Route POST /api/v1/transcription/images/materials may not have authentication
⚠️ Route POST /api/v1/transcription/images/materials may be missing error handling
⚠️ Route GET /api/v1/transcription/status may not have authentication
⚠️ Route POST /api/v1/users may be missing error handling
⚠️ Route PUT /api/v1/users/:id may be missing error handling
✅ Audited 233 endpoints

### Routes

ℹ️ 14 routes have authentication, 18 may be missing it
ℹ️ 33 routes have error handling, 0 may be missing it
ℹ️ 31 routes have input validation, 0 may be missing it
⚠️ 18 routes may be missing authentication

### Database

✅ Database connection successful
❌ Read test failed: 
Invalid `prisma.customer.count()` invocation in
/Users/andrew/Documents/fs-tech/the-service-department-app/backend/scripts/backend-audit.ts:275:51

  272 
  273 // Test read operation
  274 try {
→ 275   const customerCount = await prisma.customer.count(
Database `andrew` does not exist on the database server
❌ Write test failed: Database `andrew` does not exist on the database server
⚠️ Schema check failed: 
Invalid `prisma.$queryRaw()` invocation:


Raw query failed. Code: `3D000`. Message: `database "andrew" does not exist`
ℹ️ Found 9 migration directories

### Middleware

✅ Authentication middleware found
✅ Rate limiting middleware found
✅ Logging middleware found
✅ Health monitoring middleware found
✅ Mobile optimization middleware found
ℹ️ Found 6 middleware files

## Recommendations

1. **Address Failed Checks** - 2 critical issues need immediate attention
2. **Review Warnings** - 286 warnings should be reviewed
4. **Sync Database Schema** - Run `npx prisma migrate deploy` or `npx prisma db push`
6. **Regular Audits** - Run this audit regularly to catch issues early
