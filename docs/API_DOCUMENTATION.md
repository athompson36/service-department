# API Documentation

## Overview

The Service Department API is a RESTful API for managing field operations, customers, jobs, invoices, and more. All endpoints require authentication via API key.

**Base URL:**
- Development: `http://localhost:4000`
- Production: `https://api.servicedepartment.com`

**API Version:** v1  
**Documentation:** Available at `/api-docs` when the server is running

## Authentication

All API endpoints require authentication using an API key. You can authenticate using one of two methods:

### Method 1: Header (Recommended)
```
x-api-key: tsd_your_api_key_here
```

### Method 2: Bearer Token
```
Authorization: Bearer tsd_your_api_key_here
```

### Getting an API Key

1. Contact your system administrator to create an API key
2. API keys are managed via the `/api/v1/api-keys` endpoints (admin only)
3. API keys follow the format: `tsd_` followed by 64 hexadecimal characters

## Response Format

### Success Response

All successful responses follow this format:

```json
{
  "data": {
    // Response data varies by endpoint
  }
}
```

For paginated responses:

```json
{
  "data": [
    // Array of items
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}
```

### Error Response

All error responses follow this format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      // Optional additional error details
    }
  }
}
```

### Common Error Codes

- `VALIDATION_ERROR` - Request validation failed
- `NOT_FOUND` - Resource not found
- `UNAUTHORIZED` - Authentication required or invalid
- `FORBIDDEN` - Insufficient permissions
- `CONFLICT` - Resource conflict (e.g., duplicate entry)
- `INTERNAL_ERROR` - Server error

## HTTP Status Codes

- `200 OK` - Request successful
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request data
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `409 Conflict` - Resource conflict
- `500 Internal Server Error` - Server error

## Rate Limiting

API requests are rate-limited to prevent abuse. Rate limits are configured per API key and can be customized by administrators.

Default limits:
- 100 requests per minute per API key
- 1000 requests per hour per API key

Rate limit headers are included in responses:
- `X-RateLimit-Limit` - Maximum requests allowed
- `X-RateLimit-Remaining` - Remaining requests in current window
- `X-RateLimit-Reset` - Time when rate limit resets (Unix timestamp)

## Endpoints

### Core Business Operations

#### Customers
- `GET /api/v1/customers` - List all customers
- `GET /api/v1/customers/:id` - Get customer by ID
- `POST /api/v1/customers` - Create new customer
- `PUT /api/v1/customers/:id` - Update customer
- `DELETE /api/v1/customers/:id` - Delete customer

#### Jobs
- `GET /api/v1/jobs` - List all jobs
- `GET /api/v1/jobs/:id` - Get job by ID
- `POST /api/v1/jobs` - Create new job
- `PUT /api/v1/jobs/:id` - Update job
- `PATCH /api/v1/jobs/:id/status` - Update job status
- `DELETE /api/v1/jobs/:id` - Delete job

#### Quotes
- `GET /api/v1/quotes` - List all quotes
- `GET /api/v1/quotes/:id` - Get quote by ID
- `POST /api/v1/quotes` - Create new quote
- `PUT /api/v1/quotes/:id` - Update quote
- `POST /api/v1/quotes/:id/send` - Send quote to customer
- `POST /api/v1/quotes/:id/accept` - Accept quote
- `DELETE /api/v1/quotes/:id` - Delete quote

#### Invoices
- `GET /api/v1/invoices` - List all invoices
- `GET /api/v1/invoices/:id` - Get invoice by ID
- `POST /api/v1/invoices` - Create new invoice
- `PUT /api/v1/invoices/:id` - Update invoice
- `POST /api/v1/invoices/:id/send` - Send invoice to customer
- `POST /api/v1/invoices/:id/mark-paid` - Mark invoice as paid
- `DELETE /api/v1/invoices/:id` - Delete invoice

### Parts & Materials

#### Parts
- `GET /api/v1/parts` - List all parts
- `GET /api/v1/parts/:id` - Get part by ID
- `POST /api/v1/parts` - Create new part
- `PUT /api/v1/parts/:id` - Update part
- `DELETE /api/v1/parts/:id` - Delete part

#### Suppliers
- `GET /api/v1/suppliers` - List all suppliers
- `GET /api/v1/suppliers/:id` - Get supplier by ID
- `POST /api/v1/suppliers` - Create new supplier
- `PUT /api/v1/suppliers/:id` - Update supplier
- `DELETE /api/v1/suppliers/:id` - Delete supplier

### Financial Operations

#### Payments
- `GET /api/v1/payments` - List all payments
- `GET /api/v1/payments/:id` - Get payment by ID
- `POST /api/v1/payments` - Record payment
- `PUT /api/v1/payments/:id` - Update payment
- `DELETE /api/v1/payments/:id` - Delete payment

#### Purchase Orders
- `GET /api/v1/purchase-orders` - List all purchase orders
- `GET /api/v1/purchase-orders/:id` - Get purchase order by ID
- `POST /api/v1/purchase-orders` - Create new purchase order
- `PUT /api/v1/purchase-orders/:id` - Update purchase order
- `POST /api/v1/purchase-orders/:id/approve` - Approve purchase order
- `DELETE /api/v1/purchase-orders/:id` - Delete purchase order

### Operations

#### Scheduling
- `GET /api/v1/scheduling` - Get schedule
- `POST /api/v1/scheduling` - Create schedule entry
- `PUT /api/v1/scheduling/:id` - Update schedule entry
- `DELETE /api/v1/scheduling/:id` - Delete schedule entry

#### Employees
- `GET /api/v1/employees` - List all employees
- `GET /api/v1/employees/:id` - Get employee by ID
- `POST /api/v1/employees` - Create new employee
- `PUT /api/v1/employees/:id` - Update employee
- `DELETE /api/v1/employees/:id` - Delete employee

### Integrations

#### QuickBooks
- `GET /api/v1/quickbooks/status` - Get QuickBooks connection status
- `POST /api/v1/quickbooks/connect` - Connect to QuickBooks
- `POST /api/v1/quickbooks/sync-invoice/:id` - Sync invoice to QuickBooks

#### Google Calendar
- `GET /api/v1/google/calendar/events` - List calendar events
- `POST /api/v1/google/calendar/events` - Create calendar event
- `PUT /api/v1/google/calendar/events/:id` - Update calendar event

### AI & Automation

#### AI Agents
- `GET /api/v1/ai-agents` - List all AI agents
- `GET /api/v1/ai-agents/:id` - Get AI agent status
- `POST /api/v1/ai-agents/:id/execute` - Execute AI agent task

#### Master AI
- `POST /api/v1/master-ai/chat` - Chat with Master AI
- `POST /api/v1/master-ai/query` - Query database via Master AI

### System

#### Health
- `GET /api/v1/health` - Health check
- `GET /api/v1/health/metrics` - System metrics

#### API Keys
- `GET /api/v1/api-keys` - List API keys (admin only)
- `POST /api/v1/api-keys` - Create API key (admin only)
- `DELETE /api/v1/api-keys/:id` - Delete API key (admin only)

## Request Examples

### Create Customer

```bash
curl -X POST https://api.servicedepartment.com/api/v1/customers \
  -H "x-api-key: tsd_your_api_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "phone": "+1-555-123-4567",
    "primaryEmail": "john@example.com",
    "notes": "Preferred contact: email"
  }'
```

### Create Job

```bash
curl -X POST https://api.servicedepartment.com/api/v1/jobs \
  -H "x-api-key: tsd_your_api_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "123e4567-e89b-12d3-a456-426614174000",
    "jobSiteAddressLine1": "123 Main St",
    "city": "San Francisco",
    "state": "CA",
    "postalCode": "94102",
    "description": "Install new electrical panel"
  }'
```

### Update Job Status

```bash
curl -X PATCH https://api.servicedepartment.com/api/v1/jobs/123e4567-e89b-12d3-a456-426614174000/status \
  -H "x-api-key: tsd_your_api_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "in-progress"
  }'
```

## Error Handling

### Validation Error Example

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": {
      "fields": {
        "email": ["Invalid email format"],
        "phone": ["Phone number is required"]
      }
    }
  }
}
```

### Not Found Error Example

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Customer with ID '123' not found"
  }
}
```

## Best Practices

1. **Always include API key in headers** - Use `x-api-key` header for authentication
2. **Handle errors gracefully** - Check error codes and messages in responses
3. **Use appropriate HTTP methods** - GET for retrieval, POST for creation, PUT for updates, DELETE for removal
4. **Validate data before sending** - Ensure required fields are present and properly formatted
5. **Respect rate limits** - Implement exponential backoff for rate limit errors
6. **Use pagination** - For list endpoints, use pagination parameters to limit response size
7. **Cache when appropriate** - Cache GET requests to reduce API calls
8. **Monitor your usage** - Check rate limit headers to monitor API usage

## Interactive Documentation

For interactive API documentation with "Try it out" functionality, visit:
- Development: `http://localhost:4000/api-docs`
- Production: `https://api.servicedepartment.com/api-docs`

The Swagger UI provides:
- Complete endpoint documentation
- Request/response schemas
- Authentication testing
- Interactive API testing

## Support

For API support, contact:
- Email: support@servicedepartment.com
- Documentation: See `/api-docs` endpoint
- Issues: Report via your system administrator
