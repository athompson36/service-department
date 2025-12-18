# The Service Department API Documentation

## Base URL

- Development: `http://localhost:4000`
- Production: `https://api.servicedepartment.com`

## API Versioning

The API supports versioning:
- **Versioned**: `/api/v1/*` (recommended for new integrations)
- **Legacy**: `/api/*` (backward compatible)

## Authentication

All API endpoints support API key authentication. API keys can be provided in two ways:

1. **Authorization Header** (recommended):
   ```
   Authorization: Bearer tsd_your_api_key_here
   ```

2. **x-api-key Header**:
   ```
   x-api-key: tsd_your_api_key_here
   ```

### Creating an API Key

```bash
POST /api/api-keys
Content-Type: application/json
Authorization: Bearer <existing_key>

{
  "name": "Mobile App Key",
  "rateLimit": 1000,
  "expiresAt": "2025-12-31T23:59:59Z"
}
```

**Response:**
```json
{
  "data": {
    "id": "...",
    "name": "Mobile App Key",
    "apiKey": "tsd_...",  // ⚠️ Only shown once - save securely!
    "rateLimit": 1000,
    "expiresAt": "2025-12-31T23:59:59Z",
    "createdAt": "2024-12-13T..."
  }
}
```

## Rate Limiting

- **Default**: 100 requests per 15 minutes per IP
- **Upload endpoints**: 5 requests per minute
- **Custom limits**: Can be set per API key

Rate limit headers are included in responses:
- `RateLimit-Limit`: Maximum requests allowed
- `RateLimit-Remaining`: Remaining requests in window
- `RateLimit-Reset`: Time when limit resets

## Mobile Optimization

For mobile clients, use query parameters to optimize responses:

- `?fields=id,name,phone` - Select specific fields
- `?include=customer,billingProfile` - Include related data
- `User-Agent: Mobile` - Automatic mobile optimizations

## Common Response Format

### Success Response
```json
{
  "data": { ... },
  "message": "Operation successful"
}
```

### Error Response
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message"
  }
}
```

## Error Codes

- `VALIDATION_ERROR` - Invalid request data
- `NOT_FOUND` - Resource not found
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INTERNAL_ERROR` - Server error

## Core Endpoints

### Customers
- `GET /api/v1/customers` - List customers
- `POST /api/v1/customers` - Create customer
- `GET /api/v1/customers/:id` - Get customer
- `PUT /api/v1/customers/:id` - Update customer
- `DELETE /api/v1/customers/:id` - Delete customer

### Jobs
- `GET /api/v1/jobs` - List jobs
- `POST /api/v1/jobs` - Create job
- `GET /api/v1/jobs/:id` - Get job
- `PUT /api/v1/jobs/:id` - Update job
- `POST /api/v1/jobs/:id/generate-quote` - Generate quote
- `POST /api/v1/jobs/:id/generate-invoice` - Generate invoice

### Quotes
- `GET /api/v1/quotes` - List quotes
- `GET /api/v1/quotes/:id` - Get quote
- `POST /api/v1/quotes/:id/approve` - Approve quote
- `POST /api/v1/quotes/:id/send` - Send quote
- `GET /api/v1/quotes/:id/document` - Get quote document (PDF/HTML)

### Invoices
- `GET /api/v1/invoices` - List invoices
- `GET /api/v1/invoices/:id` - Get invoice
- `POST /api/v1/invoices/:id/send` - Send invoice
- `GET /api/v1/invoices/:id/document` - Get invoice document (PDF/HTML)

### Payments
- `POST /api/v1/payments/customer` - Record customer payment
- `GET /api/v1/payments/supplier/scheduled` - Get scheduled supplier payments
- `GET /api/v1/payments/cash-flow` - Get cash flow data

### Scheduling
- `POST /api/v1/jobs/:id/schedule` - Schedule a job
- `GET /api/v1/jobs/:id/conflicts` - Check scheduling conflicts
- `GET /api/v1/scheduling/upcoming` - Get upcoming scheduled jobs

### Compliance
- `GET /api/v1/compliance` - List compliance items
- `POST /api/v1/compliance` - Create compliance item
- `GET /api/v1/compliance/upcoming` - Get upcoming compliance items
- `GET /api/v1/compliance/reminders` - Get compliance reminders

### Bank Accounts
- `POST /api/v1/bank-accounts/link-token` - Get Plaid link token
- `POST /api/v1/bank-accounts/exchange-token` - Connect bank account
- `GET /api/v1/bank-accounts` - List bank accounts
- `POST /api/v1/bank-accounts/:id/sync` - Sync transactions

### QuickBooks
- `POST /api/v1/quickbooks/configure` - Configure QuickBooks
- `POST /api/v1/quickbooks/invoices/:id/export` - Export invoice to QuickBooks
- `GET /api/v1/quickbooks/reconciliation` - Get reconciliation report

### Email
- `POST /api/v1/emails/configure` - Configure email service
- `POST /api/v1/emails/draft/quote/:quoteId` - Create quote email draft
- `POST /api/v1/emails/:id/approve` - Approve email
- `POST /api/v1/emails/:id/send` - Send email

### Transcription & OCR
- `POST /api/v1/transcription/audio` - Transcribe audio file
- `POST /api/v1/transcription/ocr` - Extract text from image
- `POST /api/v1/transcription/business-card` - Extract business card data
- `POST /api/v1/transcription/images/materials` - Extract materials from photos

## Interactive Documentation

Visit `/api-docs` for interactive Swagger/OpenAPI documentation:
- `http://localhost:4000/api-docs` (development)
- `https://api.servicedepartment.com/api-docs` (production)

## Examples

### Create a Customer
```bash
curl -X POST http://localhost:4000/api/v1/customers \
  -H "Authorization: Bearer tsd_..." \
  -H "Content-Type: application/json" \
  -d '{
    "name": "ACME Corporation",
    "phone": "555-1234",
    "primaryEmail": "contact@acme.com"
  }'
```

### Create a Job
```bash
curl -X POST http://localhost:4000/api/v1/jobs \
  -H "Authorization: Bearer tsd_..." \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "customer_id_here",
    "jobSiteAddressLine1": "123 Main St",
    "city": "Grand Forks",
    "state": "ND",
    "postalCode": "58201",
    "notes": "Install new electrical panel"
  }'
```

### Generate Quote
```bash
curl -X POST http://localhost:4000/api/v1/jobs/job_id_here/generate-quote \
  -H "Authorization: Bearer tsd_..." \
  -H "Content-Type: application/json" \
  -d '{
    "useAI": true,
    "photoUrls": ["https://..."],
    "quoteConfig": {
      "materialMarkup": 30,
      "serviceFee": 50
    }
  }'
```

## Best Practices

1. **Always use API versioning** (`/api/v1/`) for new integrations
2. **Store API keys securely** - they're only shown once
3. **Handle rate limits** - check `RateLimit-Remaining` header
4. **Use field selection** for mobile - reduce payload size
5. **Handle errors gracefully** - check error codes and messages
6. **Use HTTPS in production** - never send API keys over HTTP










