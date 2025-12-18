#!/bin/bash

# Setup automatic database backups
# This script sets up a cron job to backup the database daily

BACKUP_DIR="$HOME/projects/the-service-department-app/backend/backups"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Create backup script
cat > "$SCRIPT_DIR/run-backup.sh" << 'EOF'
#!/bin/bash
cd "$(dirname "$0")/.."
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/service_department?schema=public"
npx ts-node scripts/backup-database.ts
EOF

chmod +x "$SCRIPT_DIR/run-backup.sh"

# Add to crontab (runs daily at 2 AM)
(crontab -l 2>/dev/null | grep -v "backup-database"; echo "0 2 * * * $SCRIPT_DIR/run-backup.sh >> $BACKUP_DIR/backup.log 2>&1") | crontab -

echo "✅ Automatic backups configured!"
echo "   Backups will run daily at 2 AM"
echo "   Backup directory: $BACKUP_DIR"









