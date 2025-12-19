#!/bin/bash

# Database Backup Script
# Creates automated backups of the PostgreSQL database
#
# Usage:
#   ./scripts/database-backup.sh [backup-name]
#
# Environment Variables:
#   DATABASE_URL - PostgreSQL connection string
#   BACKUP_DIR - Directory to store backups (default: ./backups)
#   BACKUP_RETENTION_DAYS - Number of days to keep backups (default: 30)

set -e

# Configuration
BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_NAME="${1:-backup_${TIMESTAMP}}"
BACKUP_FILE="${BACKUP_DIR}/${BACKUP_NAME}.sql"
BACKUP_FILE_COMPRESSED="${BACKUP_FILE}.gz"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}🗄️  Database Backup Script${NC}"
echo ""

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
  echo -e "${RED}❌ Error: DATABASE_URL environment variable is not set${NC}"
  exit 1
fi

# Parse DATABASE_URL to extract connection details
# Format: postgresql://user:password@host:port/database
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

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

echo -e "${YELLOW}📦 Creating backup: ${BACKUP_NAME}${NC}"
echo "   Database: $DB_NAME"
echo "   Host: $DB_HOST:$DB_PORT"
echo "   Backup file: $BACKUP_FILE_COMPRESSED"
echo ""

# Set PGPASSWORD for pg_dump
export PGPASSWORD="$DB_PASSWORD"

# Create backup
if pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  --no-owner \
  --no-acl \
  --clean \
  --if-exists \
  --format=plain \
  > "$BACKUP_FILE" 2>/dev/null; then
  
  # Compress backup
  gzip -f "$BACKUP_FILE"
  
  # Get file size
  BACKUP_SIZE=$(du -h "$BACKUP_FILE_COMPRESSED" | cut -f1)
  
  echo -e "${GREEN}✅ Backup created successfully!${NC}"
  echo "   File: $BACKUP_FILE_COMPRESSED"
  echo "   Size: $BACKUP_SIZE"
  echo ""
  
  # Clean up old backups
  echo -e "${YELLOW}🧹 Cleaning up old backups (older than ${BACKUP_RETENTION_DAYS} days)...${NC}"
  find "$BACKUP_DIR" -name "*.sql.gz" -type f -mtime +$BACKUP_RETENTION_DAYS -delete
  OLD_BACKUPS_COUNT=$(find "$BACKUP_DIR" -name "*.sql.gz" -type f | wc -l)
  echo "   Remaining backups: $OLD_BACKUPS_COUNT"
  echo ""
  
  # List recent backups
  echo -e "${GREEN}📋 Recent backups:${NC}"
  ls -lh "$BACKUP_DIR"/*.sql.gz 2>/dev/null | tail -5 | awk '{print "   " $9 " (" $5 ")"}'
  echo ""
  
else
  echo -e "${RED}❌ Error: Backup failed${NC}"
  exit 1
fi

# Unset PGPASSWORD
unset PGPASSWORD

echo -e "${GREEN}✅ Backup process completed!${NC}"

