# Database Management Guide

This guide covers database management tasks including seeding, backups, restores, and integrity checks.

## Table of Contents

- [Database Seeding](#database-seeding)
- [Database Backups](#database-backups)
- [Database Restore](#database-restore)
- [Integrity Checks](#integrity-checks)
- [Performance Indexes](#performance-indexes)

## Database Seeding

### Running the Seed Script

The seed script populates the database with sample data for development and testing.

```bash
# Using Prisma CLI (recommended)
cd backend
npx prisma db seed

# Or directly with ts-node
npx ts-node prisma/seed.ts
```

### What Gets Seeded

- **3 Sample Customers** (Acme Corporation, Smith Residence, Johnson Industries)
- **2 Billing Profiles** (one for each customer)
- **5 Sample Parts** (various categories)
- **2 Suppliers** (ABC Supply Co, XYZ Materials)
- **3 Sample Jobs** (different statuses)
- **2 Sample Quotes** (sent and accepted)
- **1 Sample Invoice** (sent status)

### Reseeding

The seed script will skip if data already exists. To reseed:

1. Clear the database (⚠️ **WARNING**: This deletes all data)
2. Run the seed script again

## Database Backups

### Manual Backup

Create a backup manually:

```bash
./scripts/database-backup.sh [backup-name]
```

Example:
```bash
./scripts/database-backup.sh pre-migration-backup
```

### Automated Backups

Set up automated daily backups using cron:

```bash
# Edit crontab
crontab -e

# Add this line for daily backups at 2 AM
0 2 * * * /path/to/service-department/scripts/database-backup-automated.sh >> /var/log/db-backup.log 2>&1
```

### Backup Configuration

Environment variables:

- `DATABASE_URL` - PostgreSQL connection string (required)
- `BACKUP_DIR` - Directory to store backups (default: `./backups`)
- `BACKUP_RETENTION_DAYS` - Days to keep backups (default: 30)

### Backup Location

Backups are stored in the `backups/` directory with the format:
- `backup_YYYYMMDD_HHMMSS.sql.gz` (compressed)

## Database Restore

### Restoring from Backup

⚠️ **WARNING**: This will replace all data in the database!

```bash
./scripts/database-restore.sh <backup-file>
```

Example:
```bash
./scripts/database-restore.sh backups/backup_20250118_120000.sql.gz
```

The script will:
1. Ask for confirmation
2. Decompress the backup (if compressed)
3. Restore the database
4. Provide next steps

### Post-Restore Steps

After restoring:
1. Run migrations if needed: `npx prisma migrate deploy`
2. Verify data integrity: `node scripts/database-integrity-check.js`
3. Check application functionality

## Integrity Checks

### Running Integrity Checks

Check database integrity:

```bash
node scripts/database-integrity-check.js
```

### What Gets Checked

1. **Foreign Key Relationships**
   - Orphaned records (references to non-existent records)
   - Broken relationships

2. **Unique Constraints**
   - Duplicate job numbers
   - Duplicate quote numbers
   - Duplicate invoice numbers
   - Duplicate customer emails (warning)

3. **Data Consistency**
   - Jobs without customers
   - Quotes without jobs
   - Invoices without jobs
   - Open time cards (warnings)

4. **Required Fields**
   - Customers without names
   - Jobs with incomplete addresses (warnings)

### Interpreting Results

- **🔴 Critical Issues**: Must be fixed (broken foreign keys, duplicate unique values)
- **🟡 Warnings**: Should be reviewed (data quality issues)

## Performance Indexes

### Applying Performance Indexes

A migration SQL file has been generated with recommended indexes:

```bash
# Apply indexes manually
psql $DATABASE_URL -f backend/prisma/migrations/add_performance_indexes/migration.sql

# Or via Prisma (if added as migration)
cd backend
npx prisma migrate deploy
```

### Index Audit

Run the index audit to see recommendations:

```bash
node scripts/database-index-audit.js > docs/DATABASE_INDEX_AUDIT.md
```

## Best Practices

1. **Regular Backups**: Set up automated daily backups
2. **Test Restores**: Periodically test restore procedures
3. **Integrity Checks**: Run integrity checks before major migrations
4. **Monitor Space**: Ensure backup directory has sufficient space
5. **Retention Policy**: Adjust `BACKUP_RETENTION_DAYS` based on needs

## Troubleshooting

### Backup Fails

- Check `DATABASE_URL` is set correctly
- Verify PostgreSQL connection
- Ensure `pg_dump` is installed
- Check disk space in backup directory

### Restore Fails

- Verify backup file is not corrupted
- Check database connection
- Ensure sufficient disk space
- Check PostgreSQL user permissions

### Integrity Check Issues

- Review the detailed report
- Fix critical issues first
- Address warnings as needed
- Re-run check after fixes

## Related Documentation

- [Database Schema](./DATABASE_SCHEMA.md)
- [Database Index Audit](./DATABASE_INDEX_AUDIT.md)
- [Developer Guide](./DEVELOPER_GUIDE.md)

