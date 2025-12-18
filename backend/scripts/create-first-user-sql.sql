-- SQL script to create first admin user
-- Run this directly in the database

-- First, generate a random API key (you'll need to hash it with bcrypt)
-- For testing, we'll create a simple key. In production, use proper bcrypt hashing.

-- Step 1: Create API key record
-- Note: The key needs to be bcrypt hashed. For testing, use: $2b$10$YourHashedKeyHere
-- You can generate a hash using Node.js: const bcrypt = require('bcrypt'); bcrypt.hash('your-key', 10)

INSERT INTO api_keys (id, key, name, rate_limit, is_active, created_at, updated_at)
VALUES (
  gen_random_uuid()::text,
  '$2b$10$rQ8K9J7L2M3N4O5P6Q7R8S9T0U1V2W3X4Y5Z6A7B8C9D0E1F2G3H4I',  -- This is a placeholder - replace with real bcrypt hash
  'Rod''s API Key',
  1000,
  true,
  NOW(),
  NOW()
) RETURNING id;

-- Step 2: Create user (use the id from above as api_key_id)
-- Replace '<api_key_id>' with the id returned from step 1

INSERT INTO users (id, email, name, role, api_key_id, is_active, created_at, updated_at)
VALUES (
  gen_random_uuid()::text,
  'rod@servicedepartment.com',
  'Rod',
  'admin',
  '<api_key_id>',  -- Replace with id from step 1
  true,
  NOW(),
  NOW()
) RETURNING id, email, name, role;

-- To get a usable API key, you'll need to:
-- 1. Generate a random string (e.g., using Node.js crypto.randomBytes(32).toString('hex'))
-- 2. Hash it with bcrypt
-- 3. Insert the hash into api_keys.key
-- 4. Save the original unhashed key for the user to use










