# How to Get an API Key for Testing

Since the user creation endpoint requires admin authentication, you need to create the first user. Here are several methods:

## Method 1: Run Script on Server (Recommended)

SSH into your server and run:

```bash
ssh andrew@192.168.4.100
cd /home/andrew/the-service-department-app/backend
docker exec -it service-department-backend-1 npx ts-node scripts/create-first-user.ts
```

This will create Rod as the first admin and give you an API key.

## Method 2: Create User Directly in Database

If you have database access, you can create a user directly:

```sql
-- Connect to database
psql -h localhost -p 5433 -U postgres -d service_department

-- Insert API key (generate a random string)
INSERT INTO api_keys (id, key, name, rate_limit, is_active, created_at, updated_at)
VALUES (
  gen_random_uuid()::text,
  '$2b$10$YOUR_HASHED_KEY_HERE',  -- Use bcrypt to hash a key
  'Rod''s API Key',
  1000,
  true,
  NOW(),
  NOW()
) RETURNING id;

-- Insert user (use the api_key_id from above)
INSERT INTO users (id, email, name, role, api_key_id, is_active, created_at, updated_at)
VALUES (
  gen_random_uuid()::text,
  'rod@servicedepartment.com',
  'Rod',
  'admin',
  '<api_key_id_from_above>',
  true,
  NOW(),
  NOW()
);
```

## Method 3: Use Existing API Key

If you already have an API key from a previous setup, use that to login.

## Method 4: Temporarily Allow Unauthenticated User Creation

You could temporarily modify the backend to allow creating the first user without authentication, then revert it. This is more complex.

## Quick Test: Use API Key Endpoint

Alternatively, you can create an API key directly:

```bash
# This might work if api-keys endpoint doesn't require auth
curl -X POST http://192.168.4.100:4000/api/v1/api-keys \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Key"}'
```

## Recommended Approach

**Use Method 1** - it's the cleanest and creates everything properly with the correct relationships.

After you have one admin user, you can create more users via the mobile app (if that feature is implemented) or via the API using that admin's API key.










