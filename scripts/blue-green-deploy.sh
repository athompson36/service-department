#!/bin/bash

# Blue-Green Deployment Script
# Implements blue-green deployment strategy for zero-downtime deployments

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
    echo "Blue-Green Deployment Script"
    echo ""
    echo "Usage: ./scripts/blue-green-deploy.sh [options]"
    echo ""
    echo "Options:"
    echo "  --deploy           - Deploy new version (green)"
    echo "  --switch           - Switch traffic to green"
    echo "  --rollback         - Rollback to blue (previous version)"
    echo "  --status           - Show current deployment status"
    echo "  --cleanup          - Clean up old deployment"
    echo ""
}

# Configuration
BLUE_PORT=4000
GREEN_PORT=4001
NGINX_CONFIG="/etc/nginx/sites-available/service-department"
CURRENT_ENV="blue"  # Track current active environment

# Check if green is running
check_green() {
    if curl -f http://localhost:$GREEN_PORT/ > /dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Check if blue is running
check_blue() {
    if curl -f http://localhost:$BLUE_PORT/ > /dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Deploy green environment
deploy_green() {
    print_info "Deploying green environment on port $GREEN_PORT..."
    
    # Build new version
    print_info "Building new version..."
    docker-compose -f docker-compose.green.yml build backend || {
        print_error "Build failed"
        exit 1
    }
    
    # Start green environment
    print_info "Starting green environment..."
    docker-compose -f docker-compose.green.yml up -d backend
    
    # Wait for green to be ready
    print_info "Waiting for green to be ready..."
    for i in {1..30}; do
        if check_green; then
            print_message "Green environment is ready"
            return 0
        fi
        sleep 2
    done
    
    print_error "Green environment failed to start"
    return 1
}

# Switch traffic to green
switch_to_green() {
    print_info "Switching traffic to green environment..."
    
    if ! check_green; then
        print_error "Green environment is not running"
        exit 1
    fi
    
    # Update Nginx configuration to point to green
    print_info "Updating Nginx configuration..."
    
    # Backup current config
    sudo cp "$NGINX_CONFIG" "${NGINX_CONFIG}.backup.$(date +%Y%m%d_%H%M%S)"
    
    # Update config to point to green
    sudo sed -i "s/proxy_pass http:\/\/localhost:$BLUE_PORT/proxy_pass http:\/\/localhost:$GREEN_PORT/g" "$NGINX_CONFIG"
    
    # Reload Nginx
    sudo nginx -t && sudo systemctl reload nginx
    
    print_message "Traffic switched to green"
    CURRENT_ENV="green"
}

# Rollback to blue
rollback_to_blue() {
    print_info "Rolling back to blue environment..."
    
    if ! check_blue; then
        print_error "Blue environment is not running"
        exit 1
    fi
    
    # Update Nginx configuration to point to blue
    print_info "Updating Nginx configuration..."
    sudo sed -i "s/proxy_pass http:\/\/localhost:$GREEN_PORT/proxy_pass http:\/\/localhost:$BLUE_PORT/g" "$NGINX_CONFIG"
    
    # Reload Nginx
    sudo nginx -t && sudo systemctl reload nginx
    
    print_message "Rolled back to blue"
    CURRENT_ENV="blue"
}

# Show status
show_status() {
    print_info "Deployment Status:"
    echo ""
    
    if check_blue; then
        print_message "Blue (port $BLUE_PORT): Running"
    else
        print_error "Blue (port $BLUE_PORT): Not running"
    fi
    
    if check_green; then
        print_message "Green (port $GREEN_PORT): Running"
    else
        print_error "Green (port $GREEN_PORT): Not running"
    fi
    
    echo ""
    print_info "Current active environment: $CURRENT_ENV"
}

# Cleanup old deployment
cleanup() {
    print_warning "This will stop the inactive environment"
    read -p "Continue? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    if [ "$CURRENT_ENV" = "green" ]; then
        print_info "Stopping blue environment..."
        docker-compose -f docker-compose.blue.yml down
    else
        print_info "Stopping green environment..."
        docker-compose -f docker-compose.green.yml down
    fi
    
    print_message "Cleanup complete"
}

# Main command handler
case "$1" in
    --deploy)
        deploy_green
        ;;
    --switch)
        switch_to_green
        ;;
    --rollback)
        rollback_to_blue
        ;;
    --status)
        show_status
        ;;
    --cleanup)
        cleanup
        ;;
    *)
        usage
        exit 1
        ;;
esac

