#!/bin/bash
# Deploy Backend Changes to Remote Server
# Usage: ./scripts/deploy-to-server.sh

set -e  # Exit on error

SERVER="andrew@192.168.4.100"
PROJECT_DIR="~/service-department"  # Update if different on server
BACKEND_DIR="${PROJECT_DIR}/backend"

echo "🚀 Deploying backend changes to ${SERVER}..."

# Step 1: Check if we have uncommitted changes (optional warning)
if [ -n "$(git status --porcelain)" ]; then
    echo "⚠️  Warning: You have uncommitted changes. Continue anyway? (y/n)"
    read -r response
    if [ "$response" != "y" ]; then
        echo "Deployment cancelled."
        exit 1
    fi
fi

# Step 2: SSH into server and deploy
ssh "${SERVER}" << 'ENDSSH'
set -e

# Find project directory if not in default location
if [ ! -d ~/service-department ]; then
    PROJECT_DIR=$(find ~ -maxdepth 3 -name "docker-compose.yml" -type f 2>/dev/null | head -1 | xargs dirname)
    if [ -z "$PROJECT_DIR" ]; then
        echo "❌ Could not find project directory. Please update PROJECT_DIR in script."
        exit 1
    fi
else
    PROJECT_DIR=~/service-department
fi

BACKEND_DIR="${PROJECT_DIR}/backend"
cd "${PROJECT_DIR}"

echo "📂 Project directory: ${PROJECT_DIR}"
echo "📦 Backend directory: ${BACKEND_DIR}"

# Check if using git (optional - skip if not using git)
if [ -d .git ]; then
    echo "📥 Pulling latest code..."
    git pull || echo "⚠️  Git pull failed or not configured, continuing..."
fi

# Navigate to backend
cd "${BACKEND_DIR}"

# Install dependencies if package.json changed
echo "📦 Checking dependencies..."
if [ -f package.json ]; then
    npm install
fi

# Run database migrations
echo "🗄️  Running database migrations..."
npm run db:migrate:deploy || echo "⚠️  Migration failed or not needed, continuing..."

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
echo "🔍 Monitor logs with: docker-compose logs -f backend"
ENDSSH

echo ""
echo "✅ Deployment to ${SERVER} completed successfully!"


