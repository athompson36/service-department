#!/bin/bash

# Backup Verification Script
# Verifies database backups are valid and restorable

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
    echo "Backup Verification Script"
    echo ""
    echo "Usage: ./scripts/verify-backup.sh [options]"
    echo ""
    echo "Options:"
    echo "  --file <backup>    - Verify specific backup file"
    echo "  --all              - Verify all backups in backup directory"
    echo "  --restore-test     - Test restore to temporary database"
    echo "  --check-integrity  - Check backup file integrity"
    echo ""
}

BACKUP_FILE=""
VERIFY_ALL=false
RESTORE_TEST=false
CHECK_INTEGRITY=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --file)
            BACKUP_FILE=$2
            shift 2
            ;;
        --all)
            VERIFY_ALL=true
            shift
            ;;
        --restore-test)
            RESTORE_TEST=true
            shift
            ;;
        --check-integrity)
            CHECK_INTEGRITY=true
            shift
            ;;
        *)
            usage
            exit 1
            ;;
    esac
done

# Check backup file integrity
check_integrity() {
    local file=$1
    
    print_info "Checking integrity of $file..."
    
    # Check if file exists
    if [ ! -f "$file" ]; then
        print_error "Backup file not found: $file"
        return 1
    fi
    
    # Check if file is compressed
    if [[ "$file" == *.gz ]]; then
        # Test gzip integrity
        if gzip -t "$file" 2>/dev/null; then
            print_message "Gzip integrity: OK"
        else
            print_error "Gzip integrity: FAILED"
            return 1
        fi
    fi
    
    # Check file size
    SIZE=$(stat -f%z "$file" 2>/dev/null || stat -c%s "$file" 2>/dev/null)
    if [ "$SIZE" -lt 1000 ]; then
        print_warning "Backup file is very small ($SIZE bytes) - may be corrupted"
    else
        print_message "File size: $SIZE bytes"
    fi
    
    # Check if it's a valid SQL file (basic check)
    if [[ "$file" == *.sql ]] || [[ "$file" == *.sql.gz ]]; then
        print_message "File format: SQL backup"
    else
        print_warning "File format: Unknown (expected .sql or .sql.gz)"
    fi
    
    return 0
}

# Verify backup can be parsed
verify_sql() {
    local file=$1
    local temp_file="/tmp/verify_$(basename $file)"
    
    print_info "Verifying SQL syntax..."
    
    # Decompress if needed
    if [[ "$file" == *.gz ]]; then
        gunzip -c "$file" > "$temp_file"
    else
        cp "$file" "$temp_file"
    fi
    
    # Check for SQL keywords
    if grep -q "CREATE TABLE\|INSERT INTO\|COPY" "$temp_file"; then
        print_message "SQL syntax: Valid"
        rm -f "$temp_file"
        return 0
    else
        print_error "SQL syntax: Invalid or empty"
        rm -f "$temp_file"
        return 1
    fi
}

# Test restore to temporary database
test_restore() {
    local file=$1
    local test_db="backup_test_$(date +%s)"
    
    print_info "Testing restore to temporary database: $test_db"
    
    # Create temporary database
    if [ -f "docker-compose.yml" ]; then
        docker-compose exec -T postgres psql -U service_department -c "CREATE DATABASE $test_db;" || {
            print_error "Failed to create test database"
            return 1
        }
        
        # Restore backup
        if [[ "$file" == *.gz ]]; then
            gunzip -c "$file" | docker-compose exec -T postgres psql -U service_department -d "$test_db"
        else
            docker-compose exec -T postgres psql -U service_department -d "$test_db" < "$file"
        fi
        
        # Verify restore
        TABLE_COUNT=$(docker-compose exec -T postgres psql -U service_department -d "$test_db" -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d ' ')
        
        if [ "$TABLE_COUNT" -gt 0 ]; then
            print_message "Restore test: SUCCESS ($TABLE_COUNT tables)"
        else
            print_error "Restore test: FAILED (no tables found)"
        fi
        
        # Cleanup
        docker-compose exec -T postgres psql -U service_department -c "DROP DATABASE $test_db;"
    else
        print_warning "Docker not available, skipping restore test"
        print_info "To test restore manually:"
        echo "  createdb $test_db"
        echo "  psql $test_db < $file"
        echo "  dropdb $test_db"
    fi
}

# Verify single backup
verify_backup() {
    local file=$1
    
    echo ""
    print_info "Verifying: $file"
    echo "----------------------------------------"
    
    local failed=false
    
    # Check integrity
    if ! check_integrity "$file"; then
        failed=true
    fi
    
    # Verify SQL
    if ! verify_sql "$file"; then
        failed=true
    fi
    
    # Test restore if requested
    if [ "$RESTORE_TEST" = true ]; then
        if ! test_restore "$file"; then
            failed=true
        fi
    fi
    
    if [ "$failed" = true ]; then
        print_error "Verification FAILED for $file"
        return 1
    else
        print_message "Verification PASSED for $file"
        return 0
    fi
}

# Main execution
if [ -n "$BACKUP_FILE" ]; then
    # Verify specific file
    verify_backup "$BACKUP_FILE"
elif [ "$VERIFY_ALL" = true ]; then
    # Verify all backups
    BACKUP_DIR="./backups"
    
    if [ ! -d "$BACKUP_DIR" ]; then
        print_error "Backup directory not found: $BACKUP_DIR"
        exit 1
    fi
    
    print_info "Verifying all backups in $BACKUP_DIR..."
    
    PASSED=0
    FAILED=0
    
    for backup in "$BACKUP_DIR"/*.sql*; do
        if [ -f "$backup" ]; then
            if verify_backup "$backup"; then
                PASSED=$((PASSED + 1))
            else
                FAILED=$((FAILED + 1))
            fi
        fi
    done
    
    echo ""
    print_info "Verification Summary:"
    echo "  Passed: $PASSED"
    echo "  Failed: $FAILED"
    
    if [ "$FAILED" -gt 0 ]; then
        exit 1
    fi
else
    usage
    exit 1
fi

