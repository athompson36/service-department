# Manual Migration: AIAgent Model

## Date: January 2025

## Overview

This migration adds a new model to the database:
- `AIAgent` - For storing custom AI agent configurations created by users

## SQL Migration

Run the following SQL commands on your database:

```sql
-- Create ai_agents table
CREATE TABLE IF NOT EXISTS "ai_agents" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "model" TEXT,
    "default_model" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "context" TEXT,
    "max_tokens" INTEGER,
    "temperature" DECIMAL(3,2),
    "api_key_env_var" TEXT,
    "metadata_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_agents_pkey" PRIMARY KEY ("id")
);

-- Create indexes for ai_agents
CREATE INDEX IF NOT EXISTS "ai_agents_status_idx" ON "ai_agents"("status");
CREATE INDEX IF NOT EXISTS "ai_agents_enabled_idx" ON "ai_agents"("enabled");
```

## Alternative: Using Prisma Migrate

If you have database access and Prisma CLI working:

```bash
cd backend
npx prisma migrate dev --name add_ai_agent_model
```

Or for production:

```bash
npx prisma migrate deploy
```

**Note:** There's currently a Prisma CLI version mismatch (CLI 7.1.0 vs project 6.19.1), so manual SQL is recommended.

## After Migration

1. Regenerate Prisma client:
   ```bash
   npx prisma generate
   ```

2. Restart the backend server

3. Test the new endpoints:
   - `GET /api/ai-agents` - Should return predefined + custom agents
   - `POST /api/ai-agents` - Create custom agent
   - `PUT /api/ai-agents/:id` - Update custom agent
   - `DELETE /api/ai-agents/:id` - Delete custom agent

## Verification

After running the migration, verify the table exists:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name = 'ai_agents';
```

The table should be listed.

## New API Endpoints

Once migration is complete, these endpoints will be available:

- `GET /api/ai-agents` - List all agents (predefined + custom)
- `GET /api/ai-agents/:id` - Get agent by ID
- `POST /api/ai-agents` - Create custom agent
- `PUT /api/ai-agents/:id` - Update custom agent
- `DELETE /api/ai-agents/:id` - Delete custom agent

## Model Schema

```prisma
model AIAgent {
  id            String    @id @default(cuid())
  name          String
  description   String?   @db.Text
  model         String?
  defaultModel  String?   @map("default_model")
  status        String    @default("active")
  enabled       Boolean   @default(true)
  context       String?   @db.Text
  maxTokens     Int?      @map("max_tokens")
  temperature   Decimal?  @db.Decimal(3, 2)
  apiKeyEnvVar  String?   @map("api_key_env_var")
  metadataJson  Json?     @map("metadata_json")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  @@index([status])
  @@index([enabled])
  @@map("ai_agents")
}
```

## Troubleshooting

### Error: Can't reach database server
- Ensure database container is running: `docker ps | grep postgres`
- Check DATABASE_URL in backend/.env file
- Verify network connectivity

### Error: Migration already exists
- Check existing migrations: `ls prisma/migrations/`
- Use `prisma migrate deploy` for production
- Or use `prisma db push` for development

### Error: Table already exists
- The table may have been created manually
- Use `prisma db push --force-reset` (WARNING: This will drop and recreate the table, losing data)
- Or manually drop the table and re-run migration

## Notes

- Predefined agents (from config) cannot be deleted
- Custom agents (from database) support full CRUD
- Both types are merged in GET endpoints
- Frontend receives unified list with `isPredefined` flag

