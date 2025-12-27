# Database Migration Instructions

## New Models Added

Two new database models have been added to support the admin-app-MacOS frontend:

1. **Schedule** - Employee scheduling management
2. **LegalDocument** - Legal document storage

## Migration Options

### Option 1: Run Migration on Server (Recommended)

If you have access to the server where the database is running:

```bash
# SSH into server
ssh andrew@192.168.4.100

# Navigate to backend directory
cd /path/to/service-department/backend

# Run migration
npx prisma migrate dev --name add_schedule_and_legal_document_models

# Or for production
npx prisma migrate deploy

# Regenerate Prisma client
npx prisma generate

# Restart backend
docker-compose restart backend
```

### Option 2: Manual SQL Migration

If you prefer to run SQL directly, see:
- `prisma/migrations/MANUAL_MIGRATION_SCHEDULE_LEGAL.md`

### Option 3: Using Docker

If the backend runs in Docker:

```bash
# Execute migration inside container
docker-compose exec backend npx prisma migrate dev --name add_schedule_and_legal_document_models

# Regenerate client
docker-compose exec backend npx prisma generate

# Restart container
docker-compose restart backend
```

## Verification

After migration, verify the tables exist:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('schedules', 'legal_documents');
```

## New API Endpoints

Once migration is complete, these endpoints will be available:

### Time Cards
- `GET /api/time-cards`
- `POST /api/time-cards`
- `PUT /api/time-cards/:id`
- `DELETE /api/time-cards/:id`

### Schedules
- `GET /api/scheduling`
- `POST /api/scheduling`
- `PUT /api/scheduling/:id`
- `DELETE /api/scheduling/:id`

### Legal Documents
- `GET /api/legal/documents`
- `POST /api/legal/documents`
- `PUT /api/legal/documents/:id`
- `DELETE /api/legal/documents/:id`

## Troubleshooting

### Error: Can't reach database server
- Ensure database is running
- Check DATABASE_URL in .env file
- Verify network connectivity

### Error: Table already exists
- Tables may have been created manually
- Run `npx prisma db pull` to sync schema
- Or skip migration if tables are correct

### Error: Foreign key constraint fails
- Ensure `jobs` and `users` tables exist
- Check that referenced IDs are valid

