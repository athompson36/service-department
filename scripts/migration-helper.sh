#!/bin/bash

# Migration Helper Script
# Assists with Prisma migrations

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
    echo "Migration Helper Script"
    echo ""
    echo "Usage: ./scripts/migration-helper.sh <command> [options]"
    echo ""
    echo "Commands:"
    echo "  create <name>        - Create new migration"
    echo "  apply                - Apply pending migrations"
    echo "  reset                - Reset database (WARNING: deletes data)"
    echo "  status               - Show migration status"
    echo "  rollback             - Rollback last migration"
    echo "  diff                 - Show schema diff"
    echo "  validate             - Validate migrations"
    echo "  format               - Format Prisma schema"
    echo ""
}

create_migration() {
    if [ -z "$2" ]; then
        print_error "Migration name required"
        echo "Usage: ./scripts/migration-helper.sh create <migration-name>"
        exit 1
    fi
    
    MIGRATION_NAME=$2
    cd backend
    
    print_info "Creating migration: $MIGRATION_NAME"
    npx prisma migrate dev --name "$MIGRATION_NAME" --create-only
    
    print_message "Migration created!"
    print_info "Edit the migration file in prisma/migrations/"
    print_info "Then run: ./scripts/migration-helper.sh apply"
}

apply_migrations() {
    cd backend
    
    print_info "Applying migrations..."
    npx prisma migrate deploy
    
    print_message "Migrations applied!"
}

reset_database() {
    print_warning "This will delete all database data!"
    read -p "Are you sure? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    cd backend
    
    print_info "Resetting database..."
    npx prisma migrate reset --force
    
    print_message "Database reset complete!"
}

show_status() {
    cd backend
    
    print_info "Migration status:"
    npx prisma migrate status
}

rollback() {
    print_warning "Rolling back last migration..."
    print_warning "This is a destructive operation!"
    read -p "Are you sure? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    cd backend
    
    # Get last migration
    LAST_MIGRATION=$(ls -t prisma/migrations | head -n 1)
    
    if [ -z "$LAST_MIGRATION" ]; then
        print_error "No migrations found"
        exit 1
    fi
    
    print_info "Rolling back: $LAST_MIGRATION"
    
    # Mark migration as rolled back
    npx prisma migrate resolve --rolled-back "$LAST_MIGRATION"
    
    print_message "Migration rolled back!"
    print_warning "You may need to manually fix the database state"
}

show_diff() {
    cd backend
    
    print_info "Schema diff:"
    npx prisma migrate diff \
        --from-schema-datamodel prisma/schema.prisma \
        --to-schema-datasource prisma/schema.prisma \
        --script
}

validate() {
    cd backend
    
    print_info "Validating migrations..."
    
    # Check schema is valid
    npx prisma validate
    
    # Check migrations
    npx prisma migrate status
    
    print_message "Validation complete!"
}

format_schema() {
    cd backend
    
    print_info "Formatting Prisma schema..."
    npx prisma format
    
    print_message "Schema formatted!"
}

case "$1" in
    create)
        create_migration "$@"
        ;;
    apply)
        apply_migrations
        ;;
    reset)
        reset_database
        ;;
    status)
        show_status
        ;;
    rollback)
        rollback
        ;;
    diff)
        show_diff
        ;;
    validate)
        validate
        ;;
    format)
        format_schema
        ;;
    *)
        usage
        exit 1
        ;;
esac

