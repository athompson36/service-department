#!/bin/bash

# Automated Database Backup Script
# Designed to be run via cron job
#
# Cron example (daily at 2 AM):
#   0 2 * * * /path/to/scripts/database-backup-automated.sh >> /var/log/db-backup.log 2>&1
#
# Environment Variables:
#   DATABASE_URL - PostgreSQL connection string
#   BACKUP_DIR - Directory to store backups (default: ./backups)
#   BACKUP_RETENTION_DAYS - Number of days to keep backups (default: 30)

set -e

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Change to project root
cd "$PROJECT_ROOT"

# Source environment variables if .env exists
if [ -f .env ]; then
  export $(cat .env | grep -v '^#' | xargs)
fi

# Run the backup script
"$SCRIPT_DIR/database-backup.sh" "auto_$(date +%Y%m%d_%H%M%S)"

