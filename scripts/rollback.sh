#!/bin/bash

# Rollback Script
# Rolls back to a previous deployment version

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

print_message() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

usage() {
    echo "Rollback Script"
    echo ""
    echo "Usage: ./scripts/rollback.sh [options]"
    echo ""
    echo "Options:"
    echo "  --version <tag>    - Rollback to specific git tag/version"
    echo "  --commit <hash>    - Rollback to specific git commit"
    echo "  --backup <file>    - Rollback using database backup file"
    echo "  --list             - List available rollback points"
    echo "  --dry-run          - Show what would be rolled back (no changes)"
    echo ""
}

ROLLBACK_VERSION=""
ROLLBACK_COMMIT=""
BACKUP_FILE=""
DRY_RUN=false
LIST_ONLY=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --version)
            ROLLBACK_VERSION=$2
            shift 2
            ;;
        --commit)
            ROLLBACK_COMMIT=$2
            shift 2
            ;;
        --backup)
            BACKUP_FILE=$2
            shift 2
            ;;
        --list)
            LIST_ONLY=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        *)
            usage
            exit 1
            ;;
    esac
done

# List rollback points
if [ "$LIST_ONLY" = true ]; then
    print_info "Available rollback points:"
    echo ""
    echo "Git Tags:"
    git tag -l --sort=-version:refname | head -10
    echo ""
    echo "Recent Commits:"
    git log --oneline -10
    exit 0
fi

# Validate rollback target
if [ -z "$ROLLBACK_VERSION" ] && [ -z "$ROLLBACK_COMMIT" ] && [ -z "$BACKUP_FILE" ]; then
    print_error "Must specify --version, --commit, or --backup"
    usage
    exit 1
fi

# Confirm rollback
print_warning "⚠️  ROLLBACK OPERATION"
print_warning "This will revert the application to a previous state"
echo ""
if [ -n "$ROLLBACK_VERSION" ]; then
    print_info "Target version: $ROLLBACK_VERSION"
elif [ -n "$ROLLBACK_COMMIT" ]; then
    print_info "Target commit: $ROLLBACK_COMMIT"
elif [ -n "$BACKUP_FILE" ]; then
    print_info "Backup file: $BACKUP_FILE"
fi

if [ "$DRY_RUN" = false ]; then
    read -p "Are you sure you want to rollback? (yes/NO) " -r
    if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        print_info "Rollback cancelled"
        exit 0
    fi
fi

# Create backup before rollback
print_info "Creating backup before rollback..."
BACKUP_NAME="pre-rollback-$(date +%Y%m%d_%H%M%S)"
if [ "$DRY_RUN" = false ]; then
    ./scripts/database-backup.sh "$BACKUP_NAME" || print_warning "Backup failed, continuing anyway"
fi

# Rollback code
if [ -n "$ROLLBACK_VERSION" ] || [ -n "$ROLLBACK_COMMIT" ]; then
    TARGET=$ROLLBACK_VERSION
    if [ -n "$ROLLBACK_COMMIT" ]; then
        TARGET=$ROLLBACK_COMMIT
    fi
    
    print_info "Rolling back code to $TARGET..."
    
    if [ "$DRY_RUN" = false ]; then
        # Checkout target version
        git checkout "$TARGET" || {
            print_error "Failed to checkout $TARGET"
            exit 1
        }
        
        # Rebuild and restart
        print_info "Rebuilding application..."
        if [ -f "docker-compose.yml" ]; then
            docker-compose build backend
            docker-compose up -d backend
        else
            cd backend
            npm install
            npm run build
            # Restart service (adjust based on your setup)
            cd ..
        fi
    else
        print_info "[DRY RUN] Would checkout $TARGET and rebuild"
    fi
fi

# Rollback database
if [ -n "$BACKUP_FILE" ]; then
    print_info "Rolling back database from backup: $BACKUP_FILE"
    
    if [ ! -f "$BACKUP_FILE" ]; then
        print_error "Backup file not found: $BACKUP_FILE"
        exit 1
    fi
    
    if [ "$DRY_RUN" = false ]; then
        # Restore database
        if [ -f "docker-compose.yml" ]; then
            docker-compose exec -T postgres psql -U service_department service_department < "$BACKUP_FILE"
        else
            psql $DATABASE_URL < "$BACKUP_FILE"
        fi
        
        print_message "Database rolled back"
    else
        print_info "[DRY RUN] Would restore database from $BACKUP_FILE"
    fi
fi

# Verify rollback
if [ "$DRY_RUN" = false ]; then
    print_info "Verifying rollback..."
    
    # Wait for service to be ready
    sleep 5
    
    # Check health endpoint
    if curl -f http://localhost:4000/ > /dev/null 2>&1; then
        print_message "Service is responding"
    else
        print_error "Service health check failed"
        print_warning "You may need to manually verify the rollback"
    fi
fi

if [ "$DRY_RUN" = false ]; then
    print_message "Rollback complete!"
    print_info "Backup created: $BACKUP_NAME"
    print_warning "Monitor the application closely after rollback"
else
    print_info "[DRY RUN] Rollback simulation complete"
fi

