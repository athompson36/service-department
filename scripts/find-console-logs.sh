#!/bin/bash

# Find Console.log Statements
# Identifies console.log, console.warn, console.error statements that should use logger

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
    echo "Find Console.log Statements"
    echo ""
    echo "Usage: ./scripts/find-console-logs.sh [options]"
    echo ""
    echo "Options:"
    echo "  --backend      - Search backend only"
    echo "  --admin        - Search admin-app only"
    echo "  --mobile       - Search mobile only"
    echo "  --all          - Search all (default)"
    echo "  --summary      - Show summary only"
    echo ""
}

SEARCH_DIRS=()
SUMMARY_ONLY=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --backend)
            SEARCH_DIRS=("backend/src")
            shift
            ;;
        --admin)
            SEARCH_DIRS=("admin-app/src")
            shift
            ;;
        --mobile)
            SEARCH_DIRS=("mobile/src")
            shift
            ;;
        --all)
            SEARCH_DIRS=("backend/src" "admin-app/src" "mobile/src")
            shift
            ;;
        --summary)
            SUMMARY_ONLY=true
            shift
            ;;
        *)
            usage
            exit 1
            ;;
    esac
done

# Default to all if not specified
if [ ${#SEARCH_DIRS[@]} -eq 0 ]; then
    SEARCH_DIRS=("backend/src" "admin-app/src" "mobile/src")
fi

print_info "Searching for console statements..."

TOTAL_COUNT=0
FILES_WITH_CONSOLE=0

for DIR in "${SEARCH_DIRS[@]}"; do
    if [ ! -d "$DIR" ]; then
        continue
    fi
    
    APP_NAME=$(echo "$DIR" | cut -d'/' -f1)
    
    if [ "$SUMMARY_ONLY" = false ]; then
        echo ""
        print_info "$APP_NAME:"
    fi
    
    # Find console.log, console.warn, console.error, console.debug
    while IFS= read -r line; do
        FILE=$(echo "$line" | cut -d':' -f1)
        LINE_NUM=$(echo "$line" | cut -d':' -f2)
        CONTENT=$(echo "$line" | cut -d':' -f3-)
        
        if [ "$SUMMARY_ONLY" = false ]; then
            echo "  $FILE:$LINE_NUM: $CONTENT"
        fi
        
        TOTAL_COUNT=$((TOTAL_COUNT + 1))
    done < <(grep -rn "console\.\(log\|warn\|error\|debug\|info\)" "$DIR" 2>/dev/null | grep -v node_modules | grep -v ".test." || true)
    
    # Count files with console statements
    FILE_COUNT=$(grep -rl "console\.\(log\|warn\|error\|debug\|info\)" "$DIR" 2>/dev/null | grep -v node_modules | wc -l | tr -d ' ')
    FILES_WITH_CONSOLE=$((FILES_WITH_CONSOLE + FILE_COUNT))
    
    if [ "$SUMMARY_ONLY" = false ]; then
        if [ "$FILE_COUNT" -gt 0 ]; then
            print_warning "Found $FILE_COUNT files with console statements in $APP_NAME"
        else
            print_message "No console statements found in $APP_NAME"
        fi
    fi
done

echo ""
print_info "Summary:"
echo "  Total console statements: $TOTAL_COUNT"
echo "  Files with console statements: $FILES_WITH_CONSOLE"

if [ "$TOTAL_COUNT" -gt 0 ]; then
    echo ""
    print_warning "Recommendation: Replace console.* with logger service"
    print_info "  Backend: import { logger } from './utils/logger'"
    print_info "  Admin App: import logger from './services/logger'"
    print_info "  Mobile App: import logger from './services/logger'"
fi

