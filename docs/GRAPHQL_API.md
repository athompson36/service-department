# GraphQL API Documentation

## Overview

The Service Department Management System provides a GraphQL API alongside the REST API. GraphQL offers a flexible query language that allows clients to request exactly the data they need.

## Endpoint

```
POST /api/graphql
GET /api/graphql (GraphiQL interface in development)
```

## GraphiQL

In development mode, you can access GraphiQL at:
```
http://localhost:3000/api/graphql
```

GraphiQL provides an interactive interface to explore the GraphQL API, test queries, and view the schema.

## Authentication

GraphQL requests use the same authentication as REST API:
- API Key in `Authorization` header: `Bearer YOUR_API_KEY`
- Optional authentication (some queries may be public)

## Queries

### Jobs

```graphql
query {
  jobs(limit: 10, status: "scheduled") {
    id
    jobNumber
    status
    customer {
      name
      phone
    }
    scheduledFor
    createdAt
  }
}

query {
  job(id: "job-id") {
    id
    jobNumber
    status
    customer {
      name
      email
    }
    quotes {
      id
      total
      status
    }
    invoices {
      id
      total
      status
    }
  }
}
```

### Customers

```graphql
query {
  customers(limit: 20) {
    id
    name
    phone
    email: primaryEmail
    jobs {
      id
      jobNumber
      status
    }
  }
}

query {
  customer(id: "customer-id") {
    id
    name
    phone
    email: primaryEmail
    addressLine1
    city
    state
    postalCode
    jobs {
      id
      jobNumber
      status
      scheduledFor
    }
  }
}
```

### Quotes

```graphql
query {
  quotes(limit: 10, status: "pending") {
    id
    quoteNumber
    total
    status
    job {
      jobNumber
      customer {
        name
      }
    }
    expiresAt
    createdAt
  }
}
```

### Invoices

```graphql
query {
  invoices(limit: 10, status: "unpaid") {
    id
    invoiceNumber
    total
    paidAmount
    status
    dueDate
    job {
      jobNumber
      customer {
        name
      }
    }
  }
}
```

### Dashboard Stats

```graphql
query {
  dashboardStats {
    totalJobs
    activeJobs
    totalCustomers
    totalRevenue
    pendingInvoices
    totalEmployees
  }
}
```

## Mutations

### Create Job

```graphql
mutation {
  createJob(input: {
    customerId: "customer-id"
    jobSiteAddressLine1: "123 Main St"
    city: "Anytown"
    state: "CA"
    postalCode: "12345"
    status: "lead"
    notes: "Initial customer request"
  }) {
    id
    jobNumber
    status
    customer {
      name
    }
  }
}
```

### Update Job

```graphql
mutation {
  updateJob(id: "job-id", input: {
    status: "scheduled"
    scheduledFor: "2024-12-20T10:00:00Z"
  }) {
    id
    status
    scheduledFor
  }
}
```

### Create Customer

```graphql
mutation {
  createCustomer(input: {
    name: "John Doe"
    phone: "555-1234"
    primaryEmail: "john@example.com"
    addressLine1: "123 Main St"
    city: "Anytown"
    state: "CA"
    postalCode: "12345"
  }) {
    id
    name
    phone
    email: primaryEmail
  }
}
```

### Approve Quote

```graphql
mutation {
  approveQuote(id: "quote-id") {
    id
    status
    job {
      id
      status
    }
  }
}
```

### Mark Invoice Paid

```graphql
mutation {
  markInvoicePaid(id: "invoice-id", amount: 1500.00) {
    id
    status
    paidAmount
    paidAt
  }
}
```

## Subscriptions

Subscriptions are not yet implemented but will support real-time updates:

```graphql
subscription {
  jobUpdated(jobId: "job-id") {
    id
    status
    updatedAt
  }
}
```

## Error Handling

GraphQL returns errors in a standardized format:

```json
{
  "errors": [
    {
      "message": "Job not found",
      "locations": [{"line": 2, "column": 3}],
      "path": ["job"]
    }
  ],
  "data": null
}
```

## Best Practices

### 1. Request Only Needed Fields

GraphQL allows you to request exactly the fields you need:

```graphql
# Good - only requested fields
query {
  jobs {
    id
    jobNumber
    status
  }
}

# Bad - requesting unnecessary fields
query {
  jobs {
    id
    jobNumber
    status
    notes
    createdAt
    updatedAt
    # ... many more fields
  }
}
```

### 2. Use Fragments for Reusability

```graphql
fragment JobFields on Job {
  id
  jobNumber
  status
  customer {
    name
  }
}

query {
  jobs {
    ...JobFields
    scheduledFor
  }
}
```

### 3. Handle Errors Gracefully

Always check for errors in the response:

```javascript
const response = await fetch('/api/graphql', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    query: `
      query {
        jobs {
          id
          jobNumber
        }
      }
    `,
  }),
});

const { data, errors } = await response.json();

if (errors) {
  console.error('GraphQL errors:', errors);
  // Handle errors
}

// Use data
console.log(data.jobs);
```

### 4. Use Variables for Dynamic Queries

```graphql
query GetJob($id: ID!) {
  job(id: $id) {
    id
    jobNumber
    status
  }
}
```

```javascript
const variables = { id: 'job-id' };
```

## Comparison with REST API

### GraphQL Advantages

- **Flexible Queries**: Request exactly the data you need
- **Single Request**: Fetch related data in one query
- **Type System**: Strong typing with schema validation
- **Introspection**: Query the schema itself

### REST API Advantages

- **Caching**: Better HTTP caching support
- **Simplicity**: Easier to understand for simple use cases
- **File Uploads**: Better support for multipart/form-data
- **Webhooks**: Event-driven architecture

## Rate Limiting

GraphQL queries are subject to the same rate limiting as REST API endpoints. Complex queries may count as multiple requests.

## Performance Considerations

1. **N+1 Queries**: Be aware of potential N+1 query problems with nested relationships
2. **Query Depth**: Limit query depth to prevent overly complex queries
3. **Field Selection**: Request only needed fields to reduce payload size
4. **Caching**: Consider caching frequently accessed data

## Examples

### Complete Example

```javascript
// Fetch jobs with customer and invoice information
const query = `
  query GetJobs($status: String, $limit: Int) {
    jobs(status: $status, limit: $limit) {
      id
      jobNumber
      status
      customer {
        id
        name
        phone
        email: primaryEmail
      }
      invoices {
        id
        invoiceNumber
        total
        status
      }
      scheduledFor
      createdAt
    }
  }
`;

const variables = {
  status: 'scheduled',
  limit: 10,
};

const response = await fetch('/api/graphql', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  },
  body: JSON.stringify({ query, variables }),
});

const { data, errors } = await response.json();
```

## Support

For questions about the GraphQL API:

1. Use GraphiQL in development to explore the schema
2. Check the REST API documentation for equivalent endpoints
3. Review error messages for detailed information
4. Contact support with your query and error details

