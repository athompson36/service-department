# Environment Configuration Guide

Complete guide to environment variables and configuration for the Service Department Management System.

## Table of Contents

- [Overview](#overview)
- [Backend Configuration](#backend-configuration)
- [Admin App Configuration](#admin-app-configuration)
- [Mobile App Configuration](#mobile-app-configuration)
- [Configuration Validation](#configuration-validation)
- [Environment-Specific Configs](#environment-specific-configs)
- [Secrets Management](#secrets-management)
- [Best Practices](#best-practices)

## Overview

The Service Department system uses environment variables for configuration. Each application has its own `.env` file based on `.env.example`.

### Quick Start

1. **Copy example files:**
   ```bash
   # Backend
   cp backend/.env.example backend/.env
   
   # Admin App
   cp admin-app/.env.example admin-app/.env
   
   # Mobile App
   cp mobile/.env.example mobile/.env
   ```

2. **Fill in required values** in each `.env` file

3. **Validate configuration:**
   ```bash
   cd backend
   npm run dev  # Will validate on startup
   ```

## Backend Configuration

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/db` |
| `API_KEY_SECRET` | Secret for API key hashing (min 32 chars) | `your-secure-random-secret-key` |

### Optional - Core

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `4000` |
| `NODE_ENV` | Environment (development/production/test) | `development` |
| `LOG_LEVEL` | Log level (debug/info/warn/error) | `info` |
| `ENABLE_FILE_LOGGING` | Enable file-based logging | `true` |
| `LOG_DIR` | Log directory | `./logs` |
| `LOG_FORMAT` | Log format (json/text) | `json` |

### Optional - AI Features

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | OpenAI API key (starts with `sk-`) |
| `OPENAI_API_KEY_*` | Per-agent API keys (optional) |
| `LOCAL_LLM_ENABLED` | Enable local LLM (true/false) |
| `LOCAL_LLM_BASE_URL` | Local LLM server URL |
| `LOCAL_LLM_API_KEY` | Local LLM API key |
| `LOCAL_LLM_DEFAULT_MODEL` | Default local LLM model |

### Optional - External Integrations

| Variable | Description |
|----------|-------------|
| `QUICKBOOKS_CLIENT_ID` | QuickBooks OAuth client ID |
| `QUICKBOOKS_CLIENT_SECRET` | QuickBooks OAuth secret |
| `PLAID_CLIENT_ID` | Plaid client ID |
| `PLAID_SECRET` | Plaid secret |
| `PLAID_ENV` | Plaid environment (sandbox/development/production) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret |
| `GOOGLE_REDIRECT_URI` | Google OAuth redirect URI |
| `SENDGRID_API_KEY` | SendGrid API key for email |
| `EMAIL_FROM` | Default sender email |
| `EMAIL_FROM_NAME` | Default sender name |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_FROM_NUMBER` | Twilio phone number |

### Optional - Monitoring

| Variable | Description |
|----------|-------------|
| `SENTRY_DSN` | Sentry error tracking DSN |
| `NEW_RELIC_LICENSE_KEY` | New Relic license key |
| `NEW_RELIC_APP_NAME` | New Relic application name |
| `DD_SERVICE` | Datadog service name |
| `DD_ENV` | Datadog environment |
| `DD_AGENT_HOST` | Datadog agent host |

### Optional - Performance

| Variable | Description | Default |
|----------|-------------|---------|
| `REDIS_URL` | Redis connection string | - |
| `MAX_FILE_SIZE` | Max file upload size (bytes) | `52428800` (50MB) |
| `MAX_REQUEST_SIZE` | Max request size (bytes) | `10485760` (10MB) |
| `RATE_LIMIT_WINDOW` | Rate limit window (ms) | `60000` |
| `RATE_LIMIT_MAX` | Max requests per window | `100` |

### Optional - Security

| Variable | Description |
|----------|-------------|
| `ENCRYPTION_KEY` | Encryption key (base64, 32+ chars) |
| `JWT_SECRET` | JWT secret (if using JWT auth) |

## Admin App Configuration

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `REACT_APP_API_URL` | Backend API URL | `http://localhost:4000` |

### Optional Variables

| Variable | Description |
|----------|-------------|
| `REACT_APP_ENV` | Environment (development/production) |
| `REACT_APP_SENTRY_DSN` | Sentry DSN for error tracking |
| `REACT_APP_DEBUG` | Enable debug mode (true/false) |
| `REACT_APP_ANALYTICS_ENABLED` | Enable analytics (true/false) |

## Mobile App Configuration

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `EXPO_PUBLIC_API_URL` | Backend API URL | `http://localhost:4000` |

### Optional Variables

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_ENV` | Environment (development/production) |
| `EXPO_PUBLIC_PUSH_NOTIFICATION_TOKEN` | Expo push notification token |
| `EXPO_PUBLIC_SENTRY_DSN` | Sentry DSN for error tracking |
| `EXPO_PUBLIC_DEBUG` | Enable debug mode (true/false) |
| `EXPO_PUBLIC_OFFLINE_MODE` | Enable offline mode (true/false) |

## Configuration Validation

The backend automatically validates configuration on startup.

### Validation Rules

1. **Required variables** must be set
2. **Format validation** for URLs, emails, etc.
3. **Length validation** for secrets
4. **Value validation** for enums (NODE_ENV, etc.)

### Validation Output

**On Success:**
```
✅ Configuration validation passed
```

**On Failure:**
```
❌ Configuration validation failed:
  • Required environment variable DATABASE_URL is not set
  • DATABASE_URL: DATABASE_URL must be a valid PostgreSQL connection string

Please fix the configuration errors and try again.
```

**Warnings:**
```
⚠️  Configuration warnings:
  • OPENAI_API_KEY: OPENAI_API_KEY must start with "sk-"
```

### Manual Validation

```bash
cd backend
npx ts-node -e "import('./src/utils/configValidator').then(m => m.validateConfigOrExit())"
```

## Environment-Specific Configs

### Development

```env
NODE_ENV=development
LOG_LEVEL=debug
ENABLE_FILE_LOGGING=true
SKIP_AUTH=false
DEBUG=true
```

### Production

```env
NODE_ENV=production
LOG_LEVEL=info
ENABLE_FILE_LOGGING=true
SKIP_AUTH=false
DEBUG=false
SENTRY_DSN=https://your-dsn@sentry.io/project-id
```

### Testing

```env
NODE_ENV=test
LOG_LEVEL=error
ENABLE_FILE_LOGGING=false
DATABASE_URL=postgresql://test:test@localhost:5432/test_db
```

## Secrets Management

### Development

For local development, use `.env` files (already in `.gitignore`):

```bash
# Generate secure secrets
openssl rand -base64 32  # For API_KEY_SECRET
openssl rand -base64 32  # For ENCRYPTION_KEY
```

### Production

**Option 1: Environment Variables**
- Set in your deployment platform (Heroku, AWS, etc.)
- Never commit to git

**Option 2: Secrets Manager**
- AWS Secrets Manager
- HashiCorp Vault
- Azure Key Vault

**Option 3: Docker Secrets**
```yaml
# docker-compose.yml
services:
  backend:
    secrets:
      - api_key_secret
      - encryption_key

secrets:
  api_key_secret:
    external: true
  encryption_key:
    external: true
```

### Best Practices

1. **Never commit secrets** to git
2. **Use different secrets** for each environment
3. **Rotate secrets** regularly
4. **Use strong secrets** (32+ characters, random)
5. **Limit access** to production secrets
6. **Audit secret access** regularly

## Best Practices

### 1. Use .env.example Files

Always keep `.env.example` files up to date with all available variables (without values).

### 2. Validate on Startup

Configuration is automatically validated on startup. Fix any errors before deploying.

### 3. Document All Variables

All environment variables should be documented in this guide.

### 4. Use Sensible Defaults

Provide sensible defaults for optional variables when possible.

### 5. Environment-Specific Values

Use different values for development, staging, and production.

### 6. Secure Secrets

- Use strong, random secrets
- Rotate secrets regularly
- Never commit secrets to git
- Use secrets management tools in production

### 7. Configuration Summary

Get a safe configuration summary (no secrets):

```typescript
import { getConfigSummary } from './utils/configValidator';
console.log(getConfigSummary());
```

## Troubleshooting

### Configuration Not Loading

1. **Check file location:** `.env` must be in the application root
2. **Check file name:** Must be exactly `.env` (not `.env.local`, etc.)
3. **Restart application:** Changes require restart

### Validation Errors

1. **Check required variables:** All required variables must be set
2. **Check format:** URLs, emails, etc. must match expected format
3. **Check length:** Secrets must meet minimum length requirements

### Environment Variables Not Available

1. **Check prefix:** Admin app uses `REACT_APP_`, mobile uses `EXPO_PUBLIC_`
2. **Check restart:** Changes require application restart
3. **Check build:** Some variables are baked in at build time

## Resources

- [Backend Configuration Source](../backend/src/config/env.ts)
- [Configuration Validator](../backend/src/utils/configValidator.ts)
- [Setup Guide](./SETUP_INSTALLATION.md)
- [Deployment Guide](./PRODUCTION_DEPLOYMENT.md)

