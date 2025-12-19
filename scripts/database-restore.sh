#!/bin/bash

# Database Restore Script
# Restores a PostgreSQL database from a backup file
#
# Usage:
#   ./scripts/database-restore.sh <backup-file>
#
# Example:
#   ./scripts/database-restore.sh backups/backup_20250118_120000.sql.gz
#
# Environment Variables:
#   DATABASE_URL - PostgreSQL connection string

set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}🔄 Database Restore Script${NC}"
echo ""

# Check if backup file is provided
if [ -z "$1" ]; then
  echo -e "${RED}❌ Error: Backup file is required${NC}"
  echo "   Usage: ./scripts/database-restore.sh <backup-file>"
  exit 1
fi

BACKUP_FILE="$1"

# Check if backup file exists
if [ ! -f "$BACKUP_FILE" ]; then
  echo -e "${RED}❌ Error: Backup file not found: $BACKUP_FILE${NC}"
  exit 1
fi

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
  echo -e "${RED}❌ Error: DATABASE_URL environment variable is not set${NC}"
  exit 1
fi

# Parse DATABASE_URL
DB_URL_REGEX="postgresql://([^:]+):([^@]+)@([^:]+):([^/]+)/(.+)"
if [[ $DATABASE_URL =~ $DB_URL_REGEX ]]; then
  DB_USER="${BASH_REMATCH[1]}"
  DB_PASSWORD="${BASH_REMATCH[2]}"
  DB_HOST="${BASH_REMATCH[3]}"
  DB_PORT="${BASH_REMATCH[4]}"
  DB_NAME="${BASH_REMATCH[5]}"
else
  echo -e "${RED}❌ Error: Invalid DATABASE_URL format${NC}"
  exit 1
fi

# Confirm restore
echo -e "${YELLOW}⚠️  WARNING: This will replace all data in the database!${NC}"
echo "   Database: $DB_NAME"
echo "   Host: $DB_HOST:$DB_PORT"
echo "   Backup file: $BACKUP_FILE"
echo ""
read -p "Are you sure you want to continue? (yes/no): " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
  echo -e "${YELLOW}❌ Restore cancelled${NC}"
  exit 0
fi

echo ""
echo -e "${YELLOW}🔄 Restoring database...${NC}"

# Set PGPASSWORD
export PGPASSWORD="$DB_PASSWORD"

# Check if backup is compressed
if [[ "$BACKUP_FILE" == *.gz ]]; then
  echo "   Decompressing backup..."
  gunzip -c "$BACKUP_FILE" | psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME"
else
  psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" < "$BACKUP_FILE"
fi

# Unset PGPASSWORD
unset PGPASSWORD

if [ $? -eq 0 ]; then
  echo ""
  echo -e "${GREEN}✅ Database restored successfully!${NC}"
  echo ""
  echo "💡 Next steps:"
  echo "   - Run database migrations if needed: npx prisma migrate deploy"
  echo "   - Verify data integrity"
  echo ""
else
  echo ""
  echo -e "${RED}❌ Error: Restore failed${NC}"
  exit 1
fi

