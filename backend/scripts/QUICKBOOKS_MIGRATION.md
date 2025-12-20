# QuickBooks Migration Guide

## Current Status
The codebase currently uses `node-quickbooks` which:
- Uses OAuth 1.0 authentication
- Has security vulnerabilities (depends on deprecated `request` package)
- Is no longer actively maintained

## Target Package
`@apigrate/quickbooks` - A maintained alternative that:
- Uses OAuth 2.0 authentication (modern standard)
- Supports automatic token refresh
- Uses native promises
- Actively maintained

## Migration Required Changes

### 1. Authentication Flow
**Current (OAuth 1.0):**
```typescript
initializeQuickBooksClient(
  consumerKey,
  consumerSecret,
  oauthToken,
  oauthTokenSecret,
  realmId,
  useSandbox
);
```

**New (OAuth 2.0):**
```typescript
import QuickBooks from '@apigrate/quickbooks';

const qb = new QuickBooks({
  clientId: consumerKey,
  clientSecret: consumerSecret,
  environment: useSandbox ? 'sandbox' : 'production',
  redirectUri: callbackUrl,
  accessToken: oauthToken, // OAuth 2.0 access token
  refreshToken: refreshToken, // OAuth 2.0 refresh token
  realmId: realmId
});
```

### 2. API Calls
**Current (Callback-based):**
```typescript
client.createInvoice(qbInvoice, (error, invoice) => {
  // handle callback
});
```

**New (Promise-based):**
```typescript
try {
  const invoice = await qb.createInvoice(qbInvoice);
  // handle success
} catch (error) {
  // handle error
}
```

### 3. Files to Update
- `src/services/quickbooksService.ts` - Complete rewrite needed
- `src/routes/quickbooks.ts` - Update route handlers
- `src/types/node-quickbooks.d.ts` - Remove or update type definitions

### 4. OAuth 2.0 Setup Required
Before migration, you'll need to:
1. Register application with Intuit Developer Portal
2. Obtain OAuth 2.0 credentials (clientId, clientSecret)
3. Implement OAuth 2.0 authorization flow
4. Store access tokens and refresh tokens securely

## Recommendation
**Option 1: Keep node-quickbooks temporarily**
- If OAuth 1.0 is still required
- Accept security vulnerabilities for now
- Plan migration to OAuth 2.0

**Option 2: Migrate to @apigrate/quickbooks**
- Requires OAuth 2.0 migration
- More secure and maintained
- Better long-term solution

## Next Steps
1. Decide on migration timeline
2. Set up OAuth 2.0 credentials with Intuit
3. Update authentication flow
4. Rewrite quickbooksService.ts
5. Update all API calls to use promises
6. Test thoroughly

