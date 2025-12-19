#!/bin/bash

# SSH and Update Docker Containers on Remote Server
# This script will SSH into the remote server and update all Docker containers

set -e

REMOTE_HOST="andrew@192.168.4.100"

echo "🔐 Connecting to $REMOTE_HOST..."
echo ""

# Try to find project directory and update containers
ssh "$REMOTE_HOST" << 'ENDSSH'
set -e

echo "✅ Connected to remote server"
echo ""

# Find project directory
PROJECT_DIR=""
if [ -d ~/service-departmen ]; then
    PROJECT_DIR=~/service-departmen
elif [ -d /opt/service-departmen ]; then
    PROJECT_DIR=/opt/service-departmen
elif [ -d /home/andrew/service-departmen ]; then
    PROJECT_DIR=/home/andrew/service-departmen
else
    echo "⚠️  Project directory not found in common locations"
    echo "   Please navigate to your project directory manually"
    exit 1
fi

cd "$PROJECT_DIR"
echo "📁 Working in: $PROJECT_DIR"
echo ""

# Check Docker status
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker daemon is not running!"
    exit 1
fi

echo "📊 Current Docker containers:"
docker ps -a
echo ""

# Check for docker-compose
if command -v docker-compose &> /dev/null; then
    COMPOSE_CMD="docker-compose"
elif docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"
else
    echo "❌ docker-compose not found!"
    exit 1
fi

# Find docker-compose file
if [ -f "docker-compose.yml" ]; then
    COMPOSE_FILE="docker-compose.yml"
elif [ -f "docker-compose.prod.yml" ]; then
    COMPOSE_FILE="docker-compose.prod.yml"
else
    echo "⚠️  No docker-compose.yml found, updating individual containers..."
    
    # Update individual containers
    for container in $(docker ps --format "{{.Names}}" 2>/dev/null); do
        echo "🔄 Updating container: $container"
        IMAGE=$(docker inspect --format='{{.Config.Image}}' "$container" 2>/dev/null || echo "")
        if [ -n "$IMAGE" ]; then
            docker stop "$container" 2>/dev/null || true
            docker pull "$IMAGE" 2>/dev/null || echo "   ⚠️  Could not pull $IMAGE"
            docker start "$container" 2>/dev/null || echo "   ⚠️  Could not restart $container"
        fi
    done
    exit 0
fi

echo "📝 Using docker-compose file: $COMPOSE_FILE"
echo ""

echo "🛑 Stopping existing containers..."
$COMPOSE_CMD -f "$COMPOSE_FILE" down

echo ""
echo "📥 Pulling latest base images..."
docker pull postgres:16-alpine || echo "⚠️  Could not pull postgres:16-alpine"
docker pull node:20-alpine || echo "⚠️  Could not pull node:20-alpine"
docker pull nginx:alpine || echo "⚠️  Could not pull nginx:alpine"

echo ""
echo "🔨 Rebuilding containers with latest images..."
$COMPOSE_CMD -f "$COMPOSE_FILE" build --no-cache --pull

echo ""
echo "🚀 Starting updated containers..."
$COMPOSE_CMD -f "$COMPOSE_FILE" up -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 5

echo ""
echo "📊 Container status:"
$COMPOSE_CMD -f "$COMPOSE_FILE" ps

echo ""
echo "✅ Docker containers updated successfully!"

ENDSSH

echo ""
echo "✅ Update complete!"

