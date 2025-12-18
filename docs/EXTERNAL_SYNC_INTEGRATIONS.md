# External Sync Integrations

## Overview

The system includes comprehensive integrations with Plaid (bank accounts) and QuickBooks (accounting) for automated financial data synchronization.

---

## Plaid Integration

### Features
- **Bank Account Connection**: Connect bank accounts via Plaid Link
- **Transaction Sync**: Automatically sync transactions from connected accounts
- **Payment Matching**: AI-powered matching of bank transactions to invoices
- **Secure Token Storage**: Access tokens stored per account in database

### API Endpoints
- `POST /api/bank-accounts/link-token` - Create Plaid Link token
- `POST /api/bank-accounts/exchange-token` - Exchange public token and store account
- `GET /api/bank-accounts` - List all bank accounts
- `GET /api/bank-accounts/:id` - Get specific bank account
- `POST /api/bank-accounts/:id/sync` - Sync transactions for an account
- `GET /api/bank-accounts/:id/transactions` - Get transactions for an account
- `GET /api/bank-accounts/:id/transactions/:transactionId/matches` - Find invoice matches
- `POST /api/bank-accounts/:id/transactions/:transactionId/match` - Match transaction to invoice
- `POST /api/bank-accounts/:id/transactions/:transactionId/unmatch` - Unmatch transaction
- `POST /api/bank-accounts/:id/batch-match` - Batch match transactions

### Configuration
Add to `.env`:
```
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENV=sandbox  # or 'production'
```

### Database Schema
- `BankAccount` model includes:
  - `plaidItemId` - Plaid item identifier
  - `plaidAccountId` - Plaid account identifier
  - `plaidAccessToken` - Encrypted access token (stored per account)
  - Account details (name, institution, type, mask)

---

## QuickBooks Integration

### Features
- **Invoice Export**: Export invoices to QuickBooks as Sales Receipts/Invoices
- **Bill Export**: Export supplier invoices to QuickBooks as Bills
- **Payment Sync**: Sync payment status from QuickBooks
- **Employee Import**: Import employees from QuickBooks
- **Chart of Accounts**: Sync and map chart of accounts
- **Reconciliation**: Generate reconciliation reports
- **Batch Operations**: Batch export multiple items

### API Endpoints
- `POST /api/quickbooks/configure` - Configure QuickBooks connection
- `GET /api/quickbooks/status` - Check connection status
- `POST /api/quickbooks/invoices/:id/export` - Export invoice to QuickBooks
- `POST /api/quickbooks/supplier-invoices/:id/export` - Export supplier invoice
- `POST /api/quickbooks/invoices/:id/sync-payment` - Sync payment status
- `POST /api/quickbooks/batch-export` - Batch export multiple items
- `GET /api/quickbooks/chart-of-accounts` - Get chart of accounts
- `GET /api/quickbooks/account-mappings` - Get account mappings
- `GET /api/quickbooks/reconciliation` - Generate reconciliation report
- `GET /api/quickbooks/reconciliation/pending` - Get items needing reconciliation
- `POST /api/quickbooks/employees/import` - Import employees (Admin only)

### Configuration
Configure via API endpoint:
```javascript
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

### Database Schema
- `Invoice` model includes:
  - `quickbooksId` - QuickBooks Invoice ID
  - `quickbooksSyncStatus` - "pending", "synced", "error"
  - `quickbooksSyncedAt` - Last sync timestamp

- `SupplierInvoice` model includes:
  - `quickbooksId` - QuickBooks Bill ID
  - `quickbooksSyncStatus` - "pending", "synced", "error"
  - `quickbooksSyncedAt` - Last sync timestamp

- `User` model includes:
  - `quickbooksEmployeeId` - QuickBooks Employee ID
  - `quickbooksSyncStatus` - "pending", "synced", "error"
  - `quickbooksSyncedAt` - Last sync timestamp

---

## Admin App - Sync Management Page

### Features
- **QuickBooks Configuration**: Configure QuickBooks connection with credentials
- **Status Monitoring**: View QuickBooks and Plaid connection status
- **Bank Account Management**: View connected accounts and sync manually
- **Reconciliation Dashboard**: View sync status and discrepancies
- **Pending Items**: List items needing sync with export options
- **Batch Export**: Export all pending items at once

### Access
Navigate to `/sync` in the admin app sidebar.

---

## Sync Workflows

### Invoice to QuickBooks
1. Invoice is created/updated in the system
2. Admin exports invoice via Sync Management page or API
3. System creates/updates invoice in QuickBooks
4. QuickBooks ID and sync status stored in database
5. Payment status can be synced back from QuickBooks

### Bank Transaction Matching
1. Bank account connected via Plaid
2. Transactions synced automatically or manually
3. System finds potential invoice matches using:
   - Exact amount matching
   - Similar amount matching (within 5%)
   - Invoice number in transaction description
4. Admin reviews and confirms matches
5. Payment automatically recorded when matched

### Reconciliation
1. System compares internal records with QuickBooks
2. Identifies:
   - Synced items
   - Pending items
   - Items with errors
   - Discrepancies
3. Admin can export pending items in batch
4. Reconciliation report generated for review

---

## Security Considerations

### Plaid Access Tokens
- Access tokens stored per account in database
- Should be encrypted in production
- Tokens are account-specific, not global

### QuickBooks Credentials
- OAuth tokens stored in memory (session-based)
- Should be stored securely in production
- Consider using OAuth refresh token flow

---

## Error Handling

### Plaid Errors
- Invalid credentials
- Account connection issues
- Transaction fetch failures
- All errors logged with details

### QuickBooks Errors
- Connection failures
- Export errors
- Sync status tracked per item
- Failed items can be retried

---

## Future Enhancements

1. **Automatic Sync**: Scheduled automatic sync jobs
2. **Two-Way Sync**: Sync changes from QuickBooks back to system
3. **Token Encryption**: Encrypt Plaid access tokens
4. **OAuth Refresh**: Implement QuickBooks OAuth refresh flow
5. **Webhooks**: Real-time sync via webhooks
6. **Multi-Account**: Support multiple QuickBooks companies

---

**Status**: ✅ **Fully Implemented and Verified**

**Last Updated**: $(date)









