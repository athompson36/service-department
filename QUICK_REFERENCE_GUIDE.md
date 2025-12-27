# Quick Reference Guide - New Endpoints

## Date: December 26, 2025

## Quick Access

### Payments Endpoints

**List All Payments**
```swift
let payments = try await APIService.shared.getPayments()
```

**Get Payment**
```swift
let payment = try await APIService.shared.getPayment(id: "customer_123")
```

**Create Payment**
```swift
let data: [String: Any?] = [
    "type": "customer",
    "invoiceId": "invoice_123",
    "amount": 1000.00,
    "paymentMethod": "check"
]
let payment = try await APIService.shared.createPayment(data: data)
```

**Update Payment**
```swift
let data: [String: Any?] = ["amount": 1200.00]
let payment = try await APIService.shared.updatePayment(id: "customer_123", data: data)
```

**Delete Payment**
```swift
try await APIService.shared.deletePayment(id: "customer_123")
```

---

### Bank Accounts Endpoints

**Create Bank Account (Manual)**
```swift
let data: [String: Any?] = [
    "name": "Main Checking",
    "institutionName": "First National Bank",
    "accountType": "checking",
    "accountSubtype": "checking",
    "mask": "1234",
    "isActive": true
]
let account = try await APIService.shared.createBankAccount(data: data)
```

---

### AI Agents Endpoints

**List All Agents**
```swift
let agents = try await APIService.shared.getAIAgents()
// Returns: predefined agents + custom agents
// Each agent has: id, name, description, model, status, enabled, isPredefined
```

**Create Custom Agent**
```swift
let data: [String: Any?] = [
    "name": "Custom Assistant",
    "description": "My custom AI agent",
    "model": "gpt-4",
    "status": "active",
    "enabled": true,
    "context": "You are a helpful assistant...",
    "maxTokens": 2000,
    "temperature": 0.7
]
let agent = try await APIService.shared.createAIAgent(data: data)
```

**Update Custom Agent**
```swift
let data: [String: Any?] = ["enabled": false]
let agent = try await APIService.shared.updateAIAgent(id: "agent_123", data: data)
```

**Delete Custom Agent**
```swift
try await APIService.shared.deleteAIAgent(id: "agent_123")
// Note: Only custom agents can be deleted, not predefined ones
```

---

### Suppliers Endpoints

**Create Supplier**
```swift
let data: [String: Any?] = [
    "name": "ABC Supplies",
    "email": "contact@abcsupplies.com",
    "phone": "555-1234",
    "address": "123 Main St"
]
let supplier = try await APIService.shared.createSupplier(data: data)
```

**Update Supplier**
```swift
let data: [String: Any?] = ["phone": "555-5678"]
let supplier = try await APIService.shared.updateSupplier(id: "supplier_123", data: data)
```

**Delete Supplier**
```swift
try await APIService.shared.deleteSupplier(id: "supplier_123")
```

---

### Employees Endpoints

**Delete Employee**
```swift
try await APIService.shared.deleteEmployee(id: "employee_123")
```

---

### Emails Endpoints

**List Emails with Folder Filter**
```swift
// The getEmails function already supports folder parameter
// Backend now properly handles: ?folder=inbox|sent|drafts|archived
let emails = try await APIService.shared.getEmails(folder: "inbox")
```

---

## Backend Endpoints (Direct API Calls)

### Payments

```bash
# List payments
GET /api/payments
GET /api/payments?type=customer
GET /api/payments?type=supplier
GET /api/payments?startDate=2025-01-01&endDate=2025-12-31

# Get payment
GET /api/payments/customer_123

# Create payment
POST /api/payments
{
  "type": "customer",
  "invoiceId": "invoice_123",
  "amount": 1000.00,
  "paymentMethod": "check"
}

# Update payment
PUT /api/payments/customer_123
{
  "amount": 1200.00
}

# Delete payment
DELETE /api/payments/customer_123
```

### Bank Accounts

```bash
# Create bank account
POST /api/bank-accounts
{
  "name": "Main Checking",
  "institutionName": "First National Bank",
  "accountType": "checking",
  "accountSubtype": "checking",
  "mask": "1234",
  "isActive": true
}
```

### AI Agents

```bash
# List all agents
GET /api/ai-agents

# Get agent
GET /api/ai-agents/agent_123

# Create custom agent
POST /api/ai-agents
{
  "name": "Custom Assistant",
  "description": "My custom AI agent",
  "model": "gpt-4",
  "status": "active",
  "enabled": true,
  "context": "You are a helpful assistant...",
  "maxTokens": 2000,
  "temperature": 0.7
}

# Update custom agent
PUT /api/ai-agents/agent_123
{
  "enabled": false
}

# Delete custom agent
DELETE /api/ai-agents/agent_123
```

### Emails

```bash
# List emails with folder filter
GET /api/emails?folder=inbox
GET /api/emails?folder=sent
GET /api/emails?folder=drafts
GET /api/emails?folder=archived
```

---

## Response Formats

### Payments

**List Response:**
```json
{
  "data": [
    {
      "id": "customer_123",
      "type": "customer",
      "amount": 1000.00,
      "invoiceNumber": "INV-001",
      "customerName": "John Doe",
      "paymentMethod": "check",
      "paymentDate": "2025-12-26T00:00:00Z",
      "createdAt": "2025-12-26T00:00:00Z",
      "invoiceId": "invoice_123",
      "jobId": "job_123"
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100
  }
}
```

### AI Agents

**List Response:**
```json
{
  "data": [
    {
      "id": "config_agent_1",
      "name": "Predefined Agent",
      "description": "A predefined agent",
      "model": "gpt-4",
      "status": "active",
      "enabled": true,
      "isPredefined": true,
      "configured": true,
      "contextLoaded": true
    },
    {
      "id": "custom_agent_1",
      "name": "Custom Agent",
      "description": "A custom agent",
      "model": "gpt-4",
      "status": "active",
      "enabled": true,
      "isPredefined": false
    }
  ]
}
```

### Bank Accounts

**Create Response:**
```json
{
  "data": {
    "id": "bank_account_1",
    "name": "Main Checking",
    "institutionName": "First National Bank",
    "accountType": "checking",
    "accountSubtype": "checking",
    "mask": "1234",
    "isActive": true,
    "createdAt": "2025-12-26T00:00:00Z",
    "updatedAt": "2025-12-26T00:00:00Z"
  }
}
```

---

## Important Notes

### Payment IDs
- Customer payments: `customer_<invoice_id>`
- Supplier payments: `supplier_<supplier_invoice_id>`
- Always include the prefix when referencing payments

### AI Agents
- Predefined agents have `isPredefined: true` and cannot be modified
- Custom agents have `isPredefined: false` and support full CRUD
- GET endpoint returns both types merged together

### Authentication
- All endpoints require authentication
- Use JWT token: `Authorization: Bearer <token>`
- Or API key: `x-api-key: <key>`

### Error Handling
- All endpoints return standard error format:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Error message"
  }
}
```

---

## Testing

### Quick Test Commands

```bash
# Set API key
export API_KEY="tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349"

# Test Payments
curl -H "x-api-key: $API_KEY" http://192.168.4.100:4000/api/payments

# Test AI Agents
curl -H "x-api-key: $API_KEY" http://192.168.4.100:4000/api/ai-agents

# Test Bank Accounts POST
curl -X POST \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","institutionName":"Test Bank"}' \
  http://192.168.4.100:4000/api/bank-accounts
```

---

## Server Information

- **Host:** andrew@192.168.4.100
- **Backend:** http://192.168.4.100:4000
- **Health:** http://192.168.4.100:4000/api/health
- **Database:** astryx_db_prod

---

**Last Updated:** December 26, 2025

