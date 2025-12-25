# Authentication Migration: API Key to Username/Password

## Overview

The authentication system has been migrated from API key-only to username/password authentication with automatic API key management. Users can now log in with their email and password, and API keys are automatically generated, linked, and rotated in the background.

## What's Been Implemented

### Backend Changes

1. **New Authentication Routes** (`backend/src/routes/auth.ts`)
   - `POST /api/v1/auth/login` - Login with email/password, returns JWT token
   - `POST /api/v1/auth/register` - Register new account, auto-generates API key
   - `POST /api/v1/auth/refresh` - Refresh JWT token
   - `POST /api/v1/auth/logout` - Logout (client-side token removal)

2. **Updated Authentication Middleware** (`backend/src/middleware/auth.ts`)
   - Now supports both JWT tokens and API keys
   - JWT tokens are checked first, then falls back to API key authentication
   - Maintains backward compatibility with existing API key usage

3. **Automatic API Key Rotation** (`backend/src/services/apiKeyRotationService.ts`)
   - Background job runs daily
   - Automatically rotates API keys 7 days before expiration
   - Updates existing API key records (maintains user.apiKeyId link)
   - Runs automatically on server startup

4. **Admin Account Creation Script** (`backend/scripts/create-admin-accounts.ts`)
   - Creates admin accounts for Andrew and Rod
   - Sets default passwords (should be changed on first login)
   - Auto-generates API keys for each admin

## How It Works

### User Login Flow

1. User submits email and password to `/api/v1/auth/login`
2. Backend verifies password using bcrypt
3. Backend ensures user has an active API key (creates one if missing)
4. Backend generates JWT token with user info and API key ID
5. Client stores JWT token and uses it for subsequent requests

### API Key Management

- **On Account Creation**: API key is automatically generated and linked to user
- **On Login**: If user doesn't have an API key, one is created automatically
- **Automatic Rotation**: Background job rotates keys 7 days before expiration
- **Transparent Updates**: When keys are rotated, the user.apiKeyId link is maintained

### Authentication Priority

1. **JWT Token** (Bearer token in Authorization header)
   - Extracted from `Authorization: Bearer <token>` header
   - Verified against JWT_SECRET
   - User info loaded from database

2. **API Key** (fallback)
   - Extracted from `x-api-key` header or `Authorization: Bearer <key>` (if starts with `tsd_`)
   - Verified against hashed keys in database
   - Maintains backward compatibility

## Database Schema

The existing schema already supports this:
- `User.passwordHash` - Stores bcrypt-hashed passwords
- `User.apiKeyId` - Links user to their API key
- `ApiKey.userId` - Links API key to user (bidirectional)

## Environment Variables

Add to `.env`:
```bash
JWT_SECRET=your-secret-key-here-change-in-production
JWT_EXPIRES_IN=7d  # Token expiration (default: 7 days)
```

## Creating Admin Accounts

Run the script to create admin accounts:

```bash
cd backend
npm run ts-node scripts/create-admin-accounts.ts
```

This creates:
- **Andrew**: `andrew@servicedepartment.com` / `ChangeMe123!`
- **Rod**: `rod@servicedepartment.com` / `ChangeMe123!`

⚠️ **IMPORTANT**: Change default passwords on first login!

## API Endpoints

### Login
```bash
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}

Response:
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "user-id",
      "email": "user@example.com",
      "name": "User Name",
      "role": "admin"
    },
    "apiKeyId": "api-key-id"
  }
}
```

### Register
```bash
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "newuser@example.com",
  "password": "password123",
  "name": "New User",
  "phone": "555-1234",
  "role": "staff"  // optional, defaults to "staff"
}

Response:
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { ... },
    "apiKeyId": "api-key-id",
    "apiKey": "tsd_...",  // Only returned on registration
    "message": "Account created successfully..."
  }
}
```

### Using JWT Token
```bash
GET /api/v1/jobs
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Frontend Updates Needed

### macOS Admin App
- Update `LoginView.swift` to use email/password instead of API key
- Update `AuthenticationManager.swift` to:
  - Store JWT token instead of API key
  - Call `/api/v1/auth/login` endpoint
  - Include `Authorization: Bearer <token>` header in requests

### iOS Mobile App
- Same updates as macOS app
- Update `LoginView.swift` and `AuthenticationManager.swift`

## Backward Compatibility

- Existing API key authentication still works
- Clients can continue using `x-api-key` header
- JWT tokens are optional enhancement
- API keys are still generated and managed automatically

## Security Features

1. **Password Hashing**: bcrypt with 12 rounds
2. **JWT Tokens**: Signed with secret, configurable expiration
3. **API Key Rotation**: Automatic rotation every 90 days (7 days before expiration)
4. **Brute Force Protection**: Rate limiting on failed login attempts
5. **Password Requirements**: Minimum 8 characters (can be enhanced)

## Next Steps

1. ✅ Backend authentication system
2. ✅ JWT token support
3. ✅ API key rotation service
4. ✅ Admin account creation script
5. ⏳ Update macOS admin app
6. ⏳ Update iOS mobile app
7. ⏳ Add password reset functionality (already exists in password-reset.ts)
8. ⏳ Add password change endpoint
9. ⏳ Add 2FA support (optional)

## Testing

1. Create admin accounts:
   ```bash
   cd backend
   npm run ts-node scripts/create-admin-accounts.ts
   ```

2. Test login:
   ```bash
   curl -X POST http://localhost:4000/api/v1/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"andrew@servicedepartment.com","password":"ChangeMe123!"}'
   ```

3. Use token for API calls:
   ```bash
   curl http://localhost:4000/api/v1/jobs \
     -H "Authorization: Bearer <token-from-login>"
   ```


