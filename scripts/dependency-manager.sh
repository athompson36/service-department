#!/bin/bash

# Dependency Management Script
# Helps manage dependencies across all applications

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
    echo "Dependency Management Script"
    echo ""
    echo "Usage: ./scripts/dependency-manager.sh <command> [options]"
    echo ""
    echo "Commands:"
    echo "  audit              - Run security audit on all apps"
    echo "  outdated           - Check for outdated dependencies"
    echo "  update             - Update dependencies (interactive)"
    echo "  update:all         - Update all dependencies (non-interactive)"
    echo "  unused             - Find unused dependencies"
    echo "  licenses            - Check license compliance"
    echo "  vulnerabilities    - Check for known vulnerabilities"
    echo "  fix                - Auto-fix vulnerabilities (npm audit fix)"
    echo "  report             - Generate dependency report"
    echo ""
}

# Run security audit
audit() {
    print_info "Running security audit..."
    
    echo ""
    print_info "Backend:"
    cd backend
    npm audit --audit-level=moderate || true
    cd ..
    
    echo ""
    print_info "Admin App:"
    cd admin-app
    npm audit --audit-level=moderate || true
    cd ..
    
    echo ""
    print_info "Mobile App:"
    cd mobile
    npm audit --audit-level=moderate || true
    cd ..
    
    print_message "Security audit complete!"
}

# Check for outdated dependencies
outdated() {
    print_info "Checking for outdated dependencies..."
    
    echo ""
    print_info "Backend:"
    cd backend
    npm outdated || true
    cd ..
    
    echo ""
    print_info "Admin App:"
    cd admin-app
    npm outdated || true
    cd ..
    
    echo ""
    print_info "Mobile App:"
    cd mobile
    npm outdated || true
    cd ..
    
    print_message "Outdated check complete!"
}

# Update dependencies (interactive)
update() {
    print_warning "This will update dependencies. Make sure you have a backup!"
    read -p "Continue? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    print_info "Updating dependencies..."
    
    if [ -n "$2" ]; then
        APP=$2
        print_info "Updating $APP..."
        cd $APP
        npm update
        cd ..
    else
        print_info "Updating Backend..."
        cd backend && npm update && cd ..
        
        print_info "Updating Admin App..."
        cd admin-app && npm update && cd ..
        
        print_info "Updating Mobile App..."
        cd mobile && npm update && cd ..
    fi
    
    print_message "Dependencies updated!"
    print_info "Run tests to ensure everything still works"
}

# Update all dependencies (non-interactive)
update_all() {
    print_info "Updating all dependencies..."
    
    cd backend && npm update && cd ..
    cd admin-app && npm update && cd ..
    cd mobile && npm update && cd ..
    
    print_message "All dependencies updated!"
}

# Find unused dependencies
unused() {
    print_info "Finding unused dependencies..."
    print_warning "This requires 'depcheck' to be installed globally: npm install -g depcheck"
    
    if ! command -v depcheck &> /dev/null; then
        print_error "depcheck not found. Install with: npm install -g depcheck"
        exit 1
    fi
    
    echo ""
    print_info "Backend:"
    cd backend
    depcheck || true
    cd ..
    
    echo ""
    print_info "Admin App:"
    cd admin-app
    depcheck || true
    cd ..
    
    echo ""
    print_info "Mobile App:"
    cd mobile
    depcheck || true
    cd ..
    
    print_message "Unused dependency check complete!"
}

# Check licenses
licenses() {
    print_info "Checking license compliance..."
    print_warning "This requires 'license-checker' to be installed: npm install -g license-checker"
    
    if ! command -v license-checker &> /dev/null; then
        print_error "license-checker not found. Install with: npm install -g license-checker"
        exit 1
    fi
    
    echo ""
    print_info "Backend:"
    cd backend
    license-checker --summary || true
    cd ..
    
    echo ""
    print_info "Admin App:"
    cd admin-app
    license-checker --summary || true
    cd ..
    
    echo ""
    print_info "Mobile App:"
    cd mobile
    license-checker --summary || true
    cd ..
    
    print_message "License check complete!"
}

# Check vulnerabilities
vulnerabilities() {
    print_info "Checking for vulnerabilities..."
    
    echo ""
    print_info "Backend:"
    cd backend
    npm audit --json | jq '.vulnerabilities | length' 2>/dev/null || npm audit 2>/dev/null || true
    cd ..
    
    echo ""
    print_info "Admin App:"
    cd admin-app
    npm audit --json | jq '.vulnerabilities | length' 2>/dev/null || npm audit 2>/dev/null || true
    cd ..
    
    echo ""
    print_info "Mobile App:"
    cd mobile
    npm audit --json | jq '.vulnerabilities | length' 2>/dev/null || npm audit 2>/dev/null || true
    cd ..
    
    print_message "Vulnerability check complete!"
}

# Auto-fix vulnerabilities
fix() {
    print_warning "This will attempt to auto-fix vulnerabilities"
    read -p "Continue? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    print_info "Fixing vulnerabilities..."
    
    cd backend && npm audit fix || true && cd ..
    cd admin-app && npm audit fix || true && cd ..
    cd mobile && npm audit fix || true && cd ..
    
    print_message "Vulnerability fix attempt complete!"
    print_info "Review changes and test thoroughly"
}

# Generate dependency report
report() {
    OUTPUT_FILE=${2:-dependency-report.md}
    print_info "Generating dependency report: $OUTPUT_FILE"
    
    cat > "$OUTPUT_FILE" << EOF
# Dependency Report

Generated: $(date)

## Backend Dependencies

\`\`\`
$(cd backend && npm list --depth=0 2>/dev/null || echo "Error generating report")
\`\`\`

## Admin App Dependencies

\`\`\`
$(cd admin-app && npm list --depth=0 2>/dev/null || echo "Error generating report")
\`\`\`

## Mobile App Dependencies

\`\`\`
$(cd mobile && npm list --depth=0 2>/dev/null || echo "Error generating report")
\`\`\`

## Security Audit Summary

### Backend
\`\`\`
$(cd backend && npm audit --json 2>/dev/null | jq -r '.metadata.vulnerabilities' || echo "Audit failed")
\`\`\`

### Admin App
\`\`\`
$(cd admin-app && npm audit --json 2>/dev/null | jq -r '.metadata.vulnerabilities' || echo "Audit failed")
\`\`\`

### Mobile App
\`\`\`
$(cd mobile && npm audit --json 2>/dev/null | jq -r '.metadata.vulnerabilities' || echo "Audit failed")
\`\`\`
EOF
    
    print_message "Dependency report generated: $OUTPUT_FILE"
}

# Main command handler
case "$1" in
    audit)
        audit
        ;;
    outdated)
        outdated
        ;;
    update)
        update "$@"
        ;;
    update:all)
        update_all
        ;;
    unused)
        unused
        ;;
    licenses)
        licenses
        ;;
    vulnerabilities)
        vulnerabilities
        ;;
    fix)
        fix
        ;;
    report)
        report "$@"
        ;;
    *)
        usage
        exit 1
        ;;
esac

