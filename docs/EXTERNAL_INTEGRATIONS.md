# External Integrations Guide

This guide covers the setup and usage of external service integrations.

## Table of Contents

- [QuickBooks Integration](#quickbooks-integration)
- [Plaid Integration](#plaid-integration)
- [Google Calendar Integration](#google-calendar-integration)
- [Email Integration (SendGrid)](#email-integration-sendgrid)
- [SMS Integration](#sms-integration)
- [OAuth Flow Helper](#oauth-flow-helper)

## QuickBooks Integration

### Setup

1. **Create QuickBooks App**
   - Go to [Intuit Developer](https://developer.intuit.com/)
   - Create a new app
   - Note your Consumer Key and Consumer Secret

2. **Configure OAuth**
   - Set redirect URI: `https://your-domain.com/api/quickbooks/callback`
   - Request scopes: `com.intuit.quickbooks.accounting`

3. **Environment Variables**
   ```bash
   QUICKBOOKS_CONSUMER_KEY=your_consumer_key
   QUICKBOOKS_CONSUMER_SECRET=your_consumer_secret
   QUICKBOOKS_SANDBOX=true  # Set to false for production
   ```

### OAuth Flow

1. **Initiate Authorization**
   ```bash
   GET /api/quickbooks/auth
   ```
   Redirects user to QuickBooks authorization page

2. **Handle Callback**
   ```bash
   GET /api/quickbooks/callback?code=xxx&realmId=xxx
   ```
   Exchanges authorization code for tokens

3. **Configure Connection**
   ```bash
   POST /api/quickbooks/configure
   {
     "consumerKey": "...",
     "consumerSecret": "...",
     "oauthToken": "...",
     "oauthTokenSecret": "...",
     "realmId": "...",
     "useSandbox": true
   }
   ```

### Usage

**Export Invoice to QuickBooks**
```bash
POST /api/quickbooks/invoices/:id/export
```

**Sync Customers**
```bash
POST /api/quickbooks/sync/customers
```

**Sync Payments**
```bash
POST /api/quickbooks/sync/payments
```

## Plaid Integration

### Setup

1. **Create Plaid Account**
   - Go to [Plaid Dashboard](https://dashboard.plaid.com/)
   - Create a new application
   - Note your Client ID and Secret

2. **Environment Variables**
   ```bash
   PLAID_CLIENT_ID=your_client_id
   PLAID_SECRET=your_secret
   PLAID_ENV=sandbox  # sandbox, development, or production
   ```

### OAuth Flow

1. **Create Link Token**
   ```bash
   POST /api/plaid/link-token
   ```

2. **Exchange Public Token**
   ```bash
   POST /api/plaid/exchange-token
   {
     "publicToken": "..."
   }
   ```

### Usage

**Get Accounts**
```bash
GET /api/plaid/accounts
```

**Get Transactions**
```bash
GET /api/plaid/transactions?startDate=2024-01-01&endDate=2024-12-31
```

**Get Balances**
```bash
GET /api/plaid/balances
```

## Google Calendar Integration

### Setup

1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Enable Google Calendar API
   - Create OAuth 2.0 credentials

2. **Environment Variables**
   ```bash
   GOOGLE_CLIENT_ID=your_client_id
   GOOGLE_CLIENT_SECRET=your_client_secret
   GOOGLE_REDIRECT_URI=https://your-domain.com/api/google/callback
   ```

### OAuth Flow

1. **Initiate Authorization**
   ```bash
   GET /api/google/auth
   ```
   Redirects user to Google authorization page

2. **Handle Callback**
   ```bash
   GET /api/google/callback?code=xxx
   ```
   Exchanges authorization code for tokens

### Usage

**Create Calendar Event**
```bash
POST /api/calendar/events
{
  "title": "Job Appointment",
  "start": "2024-01-15T10:00:00Z",
  "end": "2024-01-15T12:00:00Z",
  "jobId": "..."
}
```

**Sync Events**
```bash
POST /api/calendar/sync
```

## Email Integration (SendGrid)

### Setup

1. **Create SendGrid Account**
   - Go to [SendGrid](https://sendgrid.com/)
   - Create API key with "Mail Send" permissions

2. **Environment Variables**
   ```bash
   SENDGRID_API_KEY=your_api_key
   SENDGRID_FROM_EMAIL=noreply@servicedepartment.com
   SENDGRID_FROM_NAME=Service Department
   ```

### Usage

**Send Email**
```bash
POST /api/emails/send
{
  "to": "customer@example.com",
  "subject": "Invoice Ready",
  "template": "invoice",
  "data": {
    "invoiceNumber": "INV-001",
    "amount": 1500.00
  }
}
```

**Email Templates**
- Templates are stored in `backend/src/services/emailTemplateService.ts`
- Customize templates as needed

## SMS Integration

### Setup

1. **Choose SMS Provider**
   - Twilio (recommended)
   - AWS SNS
   - Other providers

2. **Environment Variables (Twilio)**
   ```bash
   TWILIO_ACCOUNT_SID=your_account_sid
   TWILIO_AUTH_TOKEN=your_auth_token
   TWILIO_PHONE_NUMBER=+1234567890
   ```

### Usage

**Send SMS**
```bash
POST /api/sms/send
{
  "to": "+1234567890",
  "message": "Your invoice is ready",
  "template": "invoice_notification"
}
```

## OAuth Flow Helper

The `oauthHelper.ts` utility provides common OAuth functionality:

```typescript
import { generateAuthUrl, exchangeCodeForTokens, getValidAccessToken } from '../utils/oauthHelper';

// Generate authorization URL
const authUrl = generateAuthUrl({
  clientId: '...',
  clientSecret: '...',
  redirectUri: '...',
  scope: ['read', 'write'],
  authUrl: 'https://provider.com/oauth/authorize',
  tokenUrl: 'https://provider.com/oauth/token',
}, 'state-value');

// Exchange code for tokens
const tokens = await exchangeCodeForTokens(code, config);

// Get valid token (auto-refresh if needed)
const accessToken = await getValidAccessToken(tokens, config);
```

## Error Handling

All integrations use:
- Retry logic with exponential backoff
- Circuit breaker pattern for service failures
- Graceful degradation when services are unavailable
- Comprehensive error logging

## Security Best Practices

1. **Store Credentials Securely**
   - Use environment variables
   - Encrypt sensitive data in database
   - Rotate credentials regularly

2. **Token Management**
   - Store refresh tokens securely
   - Implement token rotation
   - Monitor token expiration

3. **API Rate Limits**
   - Respect provider rate limits
   - Implement request queuing
   - Use exponential backoff

## Troubleshooting

### QuickBooks
- **Error: "Invalid OAuth token"** - Token may have expired, refresh tokens
- **Error: "Realm ID mismatch"** - Ensure correct realm ID is used

### Plaid
- **Error: "Invalid public token"** - Token expires quickly, exchange immediately
- **Error: "Item not found"** - Bank connection may have been removed

### Google Calendar
- **Error: "Invalid grant"** - Refresh token may have been revoked
- **Error: "Insufficient permissions"** - Check OAuth scopes

## Related Documentation

- [API Documentation](./API_DOCUMENTATION.md)
- [Security Guide](./SECURITY.md)
- [Developer Guide](./DEVELOPER_GUIDE.md)

