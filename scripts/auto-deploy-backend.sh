#!/bin/bash
# Auto-Deploy Backend Changes
# Monitors backend code changes and automatically deploys to remote server
# Usage: ./scripts/auto-deploy-backend.sh [--watch] [--once]

set -e

SERVER="andrew@192.168.4.100"
PROJECT_DIR="service-department"  # Will be auto-detected on server
BACKEND_DIR="backend"
WATCH_MODE=false
ONCE_MODE=false

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --watch)
            WATCH_MODE=true
            shift
            ;;
        --once)
            ONCE_MODE=true
            shift
            ;;
        *)
            echo "Unknown option: $1"
            echo "Usage: $0 [--watch] [--once]"
            exit 1
            ;;
    esac
done

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Detect what changed
detect_changes() {
    local changes=""
    
    # Check if package.json changed
    if git diff --name-only HEAD@{1} HEAD 2>/dev/null | grep -q "package.json\|package-lock.json"; then
        changes="${changes} dependencies"
    fi
    
    # Check if schema.prisma changed
    if git diff --name-only HEAD@{1} HEAD 2>/dev/null | grep -q "schema.prisma"; then
        changes="${changes} schema"
    fi
    
    # Check if any backend code changed
    if git diff --name-only HEAD@{1} HEAD 2>/dev/null | grep -q "^backend/"; then
        changes="${changes} code"
    fi
    
    echo "$changes"
}

# Deploy to server
deploy_to_server() {
    local change_type="$1"
    
    log_info "Deploying to ${SERVER}..."
    log_info "Detected changes: ${change_type:-general code update}"
    
    ssh "${SERVER}" << ENDSSH
set -e

# Find project directory
PROJECT_DIR=\$(find ~ -maxdepth 3 -name "docker-compose.yml" -type f 2>/dev/null | head -1 | xargs dirname)
if [ -z "\$PROJECT_DIR" ]; then
    # Try common locations
    if [ -d ~/service-department ]; then
        PROJECT_DIR=~/service-department
    elif [ -d /home/andrew/service-department ]; then
        PROJECT_DIR=/home/andrew/service-department
    else
        echo "❌ Could not find project directory"
        exit 1
    fi
fi

BACKEND_DIR="\${PROJECT_DIR}/backend"
cd "\${PROJECT_DIR}"

echo "📂 Project directory: \${PROJECT_DIR}"
echo "📦 Backend directory: \${BACKEND_DIR}"

# Check if using git
if [ -d .git ]; then
    echo "📥 Pulling latest code..."
    git pull || echo "⚠️  Git pull failed or not configured, continuing..."
fi

# Navigate to backend
cd "\${BACKEND_DIR}"

# Install dependencies if package.json changed
if echo "$change_type" | grep -q "dependencies"; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Run database migrations if schema changed
if echo "$change_type" | grep -q "schema"; then
    echo "🗄️  Running database migrations..."
    npm run db:migrate:deploy || echo "⚠️  Migration failed or not needed, continuing..."
    
    # Also generate Prisma client
    echo "🔧 Generating Prisma Client..."
    npm run db:generate || true
fi

# Rebuild and restart backend container
echo "🔨 Rebuilding backend container..."
docker-compose build backend

echo "🔄 Restarting backend service..."
docker-compose up -d backend

# Wait for container to start
echo "⏳ Waiting for container to start..."
sleep 10

# Verify container is running
echo "✅ Verifying container status..."
if docker ps | grep -q "service-department-backend"; then
    echo "✅ Backend container is running"
else
    echo "❌ Backend container is not running!"
    echo "📋 Container logs:"
    docker-compose logs --tail=50 backend
    exit 1
fi

# Check health endpoint
echo "🏥 Checking health endpoint..."
if curl -f -s http://localhost:4000/health > /dev/null; then
    echo "✅ Health check passed"
else
    echo "❌ Health check failed!"
    echo "📋 Container logs:"
    docker-compose logs --tail=50 backend
    exit 1
fi

# Show recent logs
echo "📋 Recent container logs:"
docker-compose logs --tail=20 backend

echo ""
echo "✅ Deployment complete and verified!"
ENDSSH

    if [ $? -eq 0 ]; then
        log_success "Deployment to ${SERVER} completed successfully!"
        return 0
    else
        log_error "Deployment failed!"
        return 1
    fi
}

# Watch for file changes (requires inotify-tools on Linux or fswatch on macOS)
watch_for_changes() {
    log_info "Watching for backend changes..."
    log_info "Press Ctrl+C to stop"
    
    # Check for fswatch (macOS) or inotifywait (Linux)
    if command -v fswatch &> /dev/null; then
        WATCHER="fswatch"
    elif command -v inotifywait &> /dev/null; then
        WATCHER="inotifywait"
    else
        log_error "No file watcher found. Install fswatch (macOS: brew install fswatch) or inotify-tools (Linux)"
        exit 1
    fi
    
    local last_deploy=0
    local debounce_seconds=5
    
    while true; do
        if [ "$WATCHER" = "fswatch" ]; then
            # macOS: fswatch
            fswatch -1 -r backend/ --exclude='.*node_modules.*' --exclude='.*\.git.*' --exclude='.*dist.*' > /dev/null 2>&1
        else
            # Linux: inotifywait
            inotifywait -r -e modify,create,delete --exclude='node_modules|\.git|dist' backend/ > /dev/null 2>&1
        fi
        
        current_time=$(date +%s)
        time_since_last_deploy=$((current_time - last_deploy))
        
        if [ $time_since_last_deploy -ge $debounce_seconds ]; then
            log_info "Changes detected, deploying..."
            change_type=$(detect_changes || echo "code")
            deploy_to_server "$change_type"
            last_deploy=$(date +%s)
        else
            log_info "Changes detected but debouncing (waiting ${debounce_seconds}s)..."
        fi
    done
}

# Main execution
main() {
    log_info "Auto-Deploy Backend Tool"
    log_info "Server: ${SERVER}"
    
    if [ "$WATCH_MODE" = true ]; then
        watch_for_changes
    else
        # Single deployment
        change_type=$(detect_changes || echo "code")
        deploy_to_server "$change_type"
    fi
}

# Run main function
main


