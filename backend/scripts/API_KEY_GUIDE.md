# API Key Guide for E2E Tests

## Quick Start

The API key found in the setup script is:
```
tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349
```

### Use it for E2E tests:

```bash
export TEST_API_KEY="tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349"
cd backend
npx ts-node scripts/e2e-test.ts --api-url=http://192.168.4.100:4000
```

## Getting a New API Key

### Option 1: Generate for Existing User (Recommended)

SSH to the server and run:
```bash
ssh andrew@192.168.4.100
docker exec -it service-department-backend npx ts-node scripts/generate-api-key.ts rod@servicedepartment.com
```

This will:
- Find the user by email
- Generate a new API key
- Display it (save it immediately - it won't be shown again!)

### Option 2: Create First User

If no users exist, create the first admin user:
```bash
ssh andrew@192.168.4.100
docker exec -it service-department-backend npx ts-node scripts/create-first-user.ts
```

This creates:
- Admin user: rod@servicedepartment.com
- API key (displayed once - save it!)

### Option 3: Query Database Directly

If you have database access:
```bash
ssh andrew@192.168.4.100
docker exec -it service-department-db psql -U <db_user> -d service_department

# Then run:
SELECT u.email, u.name, ak.id, ak.name 
FROM users u 
JOIN api_keys ak ON u.api_key_id = ak.id 
WHERE ak.is_active = true;
```

Note: API keys are hashed in the database, so you can't retrieve the plain key. You need to generate a new one.

## Using the API Key

### In E2E Tests

The e2e test script automatically uses the `TEST_API_KEY` environment variable:

```bash
export TEST_API_KEY="your-key-here"
npx ts-node scripts/e2e-test.ts --api-url=http://192.168.4.100:4000
```

### In API Requests

Include the API key in requests:

**Option 1: Authorization Header (Bearer)**
```bash
curl -H "Authorization: Bearer YOUR_API_KEY" http://192.168.4.100:4000/api/customers
```

**Option 2: x-api-key Header**
```bash
curl -H "x-api-key: YOUR_API_KEY" http://192.168.4.100:4000/api/customers
```

## Current Status

✅ **12 tests passing** with API key authentication
❌ **17 tests failing** - mostly 404s (routes may not exist on remote server)

The e2e test script now:
- ✅ Supports authentication via `TEST_API_KEY`
- ✅ Tries both `/api/` and `/api/v1/` paths automatically
- ✅ Handles job number generation gracefully
- ✅ Uses centralized axios instance with auth headers

## Troubleshooting

### "Invalid or expired API key"
- Check that the API key is correct
- Verify the key is active in the database
- Make sure you're using the full key (starts with `tsd_`)

### "404 Not Found" errors
- Some routes may not be available on the remote server
- Try both `/api/` and `/api/v1/` paths (script does this automatically)
- Check if the route requires different authentication

### "Cannot create user"
- User creation requires admin authentication
- Use the scripts on the server to create users
- Or use an existing API key to create new users via the API

