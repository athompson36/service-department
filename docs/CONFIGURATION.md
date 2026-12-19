# Configuration Documentation

## Overview

This document describes all configuration options for The Service Department system, including environment variables, Docker configuration, and integration setup.

## Environment Variables

### Backend Configuration

Create `backend/.env` file with the following variables:

#### Database

```env
# PostgreSQL connection string
DATABASE_URL="postgresql://user:password@localhost:5432/service_department"
```

**Required:** Yes  
**Format:** PostgreSQL connection URI  
**Example:** `postgresql://postgres:password@localhost:5432/service_department`

#### Server

```env
# Server port
PORT=4000

# Node environment
NODE_ENV=development  # or "production"
```

**Required:** PORT (defaults to 4000)  
**NODE_ENV:** Controls logging, error handling, and optimizations

#### OpenAI Integration

```env
# OpenAI API key for AI features
OPENAI_API_KEY=sk-your-openai-api-key-here

# Optional: Per-agent API keys
OPENAI_API_KEY_JOB_INTERPRETATION=sk-agent-specific-key
OPENAI_API_KEY_IMAGE_ANALYSIS=sk-agent-specific-key
OPENAI_API_KEY_VOICE_TRANSCRIPTION=sk-agent-specific-key
```

**Required:** For AI features  
**Format:** OpenAI API key starting with `sk-`

#### Error Tracking (Sentry)

```env
# Sentry DSN for error tracking
SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
```

**Required:** No (optional but recommended for production)  
**Format:** Sentry DSN URL

#### Logging

```env
# Log level: debug, info, warn, error
LOG_LEVEL=info

# Enable file-based logging
ENABLE_FILE_LOGGING=true

# Log directory
LOG_DIR=./logs

# Log format: json or text
LOG_FORMAT=json
```

**Required:** No (defaults provided)  
**LOG_LEVEL:** Controls verbosity (debug shows most, error shows least)  
**ENABLE_FILE_LOGGING:** Write logs to files (recommended for production)

#### API Security

```env
# Secret for API key hashing
API_KEY_SECRET=your-secret-key-here
```

**Required:** Yes (for API key generation)  
**Format:** Any secure random string

#### Google Integration

```env
# Google OAuth credentials
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:4000/api/v1/google/callback
GOOGLE_REFRESH_TOKEN=your-refresh-token
```

**Required:** For Google Calendar/Gmail integration  
**Format:** OAuth credentials from Google Cloud Console

#### Plaid Integration

```env
# Plaid API credentials
PLAID_CLIENT_ID=your-plaid-client-id
PLAID_SECRET=your-plaid-secret
PLAID_ENV=sandbox  # or "production"
```

**Required:** For bank account integration  
**PLAID_ENV:** Use "sandbox" for development, "production" for live

#### QuickBooks Integration

```env
# QuickBooks OAuth credentials
QUICKBOOKS_CONSUMER_KEY=your-consumer-key
QUICKBOOKS_CONSUMER_SECRET=your-consumer-secret
QUICKBOOKS_OAUTH_TOKEN=your-oauth-token
QUICKBOOKS_OAUTH_TOKEN_SECRET=your-oauth-token-secret
QUICKBOOKS_REALM_ID=your-realm-id
QUICKBOOKS_USE_SANDBOX=true  # or false for production
```

**Required:** For QuickBooks integration  
**Format:** QuickBooks OAuth credentials

#### Email Service

```env
# SMTP configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM=noreply@servicedepartment.com
```

**Required:** For email sending  
**Format:** Standard SMTP configuration

#### SMS Service

```env
# Twilio configuration (example)
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

**Required:** For SMS notifications  
**Format:** Twilio credentials

### Admin Dashboard Configuration

Create `admin-app/.env`:

```env
# Backend API URL
REACT_APP_API_URL=http://localhost:4000

# Environment
REACT_APP_ENV=development
```

**Required:** REACT_APP_API_URL  
**Format:** Full URL to backend API

### Mobile App Configuration

Create `mobile-app/.env`:

```env
# Backend API URL
EXPO_PUBLIC_API_URL=http://localhost:4000

# Environment
EXPO_PUBLIC_ENV=development
```

**Required:** EXPO_PUBLIC_API_URL  
**Format:** Full URL to backend API

## Docker Configuration

### docker-compose.yml

Key configuration sections:

```yaml
services:
  backend:
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/service_department
      - NODE_ENV=production
      - PORT=4000
    env_file:
      - .env
```

**Note:** Environment variables in `docker-compose.yml` override `.env` file values.

### Environment File for Docker

Create `.env` in project root:

```env
# Database
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your-secure-password
POSTGRES_DB=service_department

# Backend
NODE_ENV=production
PORT=4000

# Add other environment variables as needed
```

## Integration Setup

### Google Calendar Integration

1. **Create Google Cloud Project:**
   - Go to [Google Cloud Console](https://console.cloud.google.com)
   - Create new project
   - Enable Google Calendar API
   - Enable Gmail API (if using email)

2. **Create OAuth Credentials:**
   - Go to APIs & Services > Credentials
   - Create OAuth 2.0 Client ID
   - Set authorized redirect URI: `http://localhost:4000/api/v1/google/callback`
   - Download credentials

3. **Configure Environment:**
   ```env
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:4000/api/v1/google/callback
   ```

4. **Get Refresh Token:**
   - Visit `/api/v1/google/auth` endpoint
   - Complete OAuth flow
   - Save refresh token to `GOOGLE_REFRESH_TOKEN`

### QuickBooks Integration

1. **Create QuickBooks App:**
   - Go to [QuickBooks Developer Portal](https://developer.intuit.com)
   - Create new app
   - Get Consumer Key and Consumer Secret

2. **Configure OAuth:**
   - Set redirect URI
   - Complete OAuth flow
   - Get OAuth token, token secret, and realm ID

3. **Configure Environment:**
   ```env
   QUICKBOOKS_CONSUMER_KEY=your-consumer-key
   QUICKBOOKS_CONSUMER_SECRET=your-consumer-secret
   QUICKBOOKS_OAUTH_TOKEN=your-oauth-token
   QUICKBOOKS_OAUTH_TOKEN_SECRET=your-oauth-token-secret
   QUICKBOOKS_REALM_ID=your-realm-id
   QUICKBOOKS_USE_SANDBOX=true
   ```

### Plaid Integration

1. **Create Plaid Account:**
   - Sign up at [Plaid](https://plaid.com)
   - Get Client ID and Secret

2. **Configure Environment:**
   ```env
   PLAID_CLIENT_ID=your-client-id
   PLAID_SECRET=your-secret
   PLAID_ENV=sandbox  # Use sandbox for development
   ```

### Sentry Error Tracking

1. **Create Sentry Project:**
   - Sign up at [Sentry](https://sentry.io)
   - Create new project (Node.js)
   - Get DSN

2. **Configure Environment:**
   ```env
   SENTRY_DSN=https://your-dsn@sentry.io/project-id
   ```

## Security Best Practices

### Production Configuration

1. **Use Strong Secrets:**
   - Generate random strings for API_KEY_SECRET
   - Use secure password generators

2. **Restrict Environment Variables:**
   - Don't commit `.env` files to git
   - Use secret management (AWS Secrets Manager, etc.)
   - Rotate secrets regularly

3. **Enable HTTPS:**
   - Use reverse proxy (nginx) with SSL
   - Configure CORS properly
   - Set secure cookies

4. **Database Security:**
   - Use strong database passwords
   - Restrict database access
   - Enable SSL for database connections
   - Regular backups

5. **API Security:**
   - Use rate limiting
   - Validate all inputs
   - Use API keys with appropriate permissions
   - Monitor for suspicious activity

## Configuration Validation

### Check Configuration

```bash
# Backend
cd backend
npm run validate-config  # If script exists

# Or manually check
node -e "require('dotenv').config(); console.log(process.env.DATABASE_URL)"
```

### Common Issues

**Missing Environment Variables:**
- Check `.env` file exists
- Verify variable names match exactly
- Check for typos

**Database Connection:**
- Verify DATABASE_URL format
- Test connection: `psql $DATABASE_URL`
- Check PostgreSQL is running

**API Keys Not Working:**
- Verify key format
- Check key is active
- Review API key permissions

## Configuration Examples

### Development

```env
NODE_ENV=development
LOG_LEVEL=debug
ENABLE_FILE_LOGGING=false
PLAID_ENV=sandbox
QUICKBOOKS_USE_SANDBOX=true
```

### Production

```env
NODE_ENV=production
LOG_LEVEL=info
ENABLE_FILE_LOGGING=true
PLAID_ENV=production
QUICKBOOKS_USE_SANDBOX=false
SENTRY_DSN=https://your-dsn@sentry.io/project-id
```

## Additional Resources

- [Setup Guide](./SETUP_INSTALLATION.md)
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)

