# Database Sync Instructions

The database schema needs to be synced with the Prisma schema to fix the 500 error on the employees endpoint.

## Option 1: Via API Endpoint (Easiest)

You can sync the database remotely via the API:

```bash
curl -X POST http://192.168.4.100:4000/api/v1/database-utilities/sync-schema \
  -H "x-api-key: YOUR_API_KEY"
```

This will:
1. Generate the Prisma Client
2. Push the schema to the database
3. Return the results

**Note:** This requires admin API key permissions.

## Option 2: Run on the Server (Recommended for Production)

SSH into your server and run:

```bash
cd /path/to/backend
export DATABASE_URL="your_database_url"
npm run db:sync
```

Or use the shell script:
```bash
cd /path/to/backend
export DATABASE_URL="your_database_url"
./scripts/sync-database.sh
```

## Option 2: Using Prisma Migrate (Production)

If you want to use migrations instead of db push:

```bash
cd /path/to/backend
export DATABASE_URL="your_database_url"
npm run db:migrate:deploy
```

## Option 3: Manual Prisma Commands

```bash
cd /path/to/backend
export DATABASE_URL="your_database_url"

# Generate Prisma Client
npx prisma generate

# Push schema to database (syncs without migrations)
npx prisma db push --accept-data-loss

# Or use migrations
npx prisma migrate deploy
```

## What This Does

1. **Generates Prisma Client** - Updates the Prisma client to match the schema
2. **Syncs Database Schema** - Updates the database tables/columns to match the Prisma schema
3. **Validates Schema** - Ensures the schema is correct

## Important Notes

- `db push` is faster but doesn't create migration history
- `migrate deploy` creates migration history (better for production)
- The `--accept-data-loss` flag may drop columns that don't exist in the new schema
- **Backup your database first** if you have important data

## After Syncing

After the sync completes, the employees endpoint should work correctly. The error was caused by missing database columns that Prisma expected based on the schema.

## Troubleshooting

If you get connection errors:
1. Verify DATABASE_URL is correct
2. Check database is accessible from the server
3. Verify database user has proper permissions

If you get schema errors:
1. Check Prisma schema file is correct
2. Review migration files if using migrations
3. Check database logs for detailed errors

