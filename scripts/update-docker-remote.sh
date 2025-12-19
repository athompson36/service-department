#!/bin/bash

# Remote Docker Container Update Script
# Run this script on the remote server (192.168.4.100) to update all Docker containers

set -e

echo "🐳 Updating Docker Containers on Remote Server"
echo "=============================================="
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker daemon is not running!"
    echo "   Please start Docker and try again."
    exit 1
fi

echo "✅ Docker daemon is running"
echo ""

# Check current containers
echo "📊 Current Docker containers:"
docker ps -a
echo ""

# Check current images
echo "📦 Current Docker images:"
docker images | head -20
echo ""

# Find docker-compose files
echo "🔍 Searching for docker-compose files..."
COMPOSE_FILES=$(find . -name "docker-compose*.yml" -o -name "docker-compose*.yaml" 2>/dev/null | head -5)

if [ -z "$COMPOSE_FILES" ]; then
    echo "⚠️  No docker-compose files found in current directory"
    echo "   Looking for common project directories..."
    
    # Check common locations
    if [ -d "/opt/service-departmen" ] || [ -d "/home/andrew/service-departmen" ] || [ -d "~/service-departmen" ]; then
        echo "   Found project directory, navigating..."
        cd ~/service-departmen 2>/dev/null || cd /opt/service-departmen 2>/dev/null || cd /home/andrew/service-departmen 2>/dev/null
        COMPOSE_FILES=$(find . -name "docker-compose*.yml" -o -name "docker-compose*.yaml" 2>/dev/null | head -5)
    fi
fi

if [ -z "$COMPOSE_FILES" ]; then
    echo ""
    echo "📋 Available options:"
    echo "   1. Update all running containers individually"
    echo "   2. Pull latest base images"
    echo ""
    read -p "Choose option (1 or 2): " option
    
    if [ "$option" = "1" ]; then
        echo ""
        echo "🔄 Updating running containers..."
        for container in $(docker ps --format "{{.Names}}"); do
            echo "   Updating container: $container"
            docker stop "$container" 2>/dev/null || true
            # Get image name
            IMAGE=$(docker inspect --format='{{.Config.Image}}' "$container")
            docker pull "$IMAGE" 2>/dev/null || echo "   ⚠️  Could not pull $IMAGE"
            docker start "$container" 2>/dev/null || echo "   ⚠️  Could not restart $container"
        done
    else
        echo ""
        echo "📥 Pulling latest base images..."
        docker pull postgres:16-alpine
        docker pull node:20-alpine
        docker pull nginx:alpine
        echo "✅ Base images updated"
    fi
else
    echo "✅ Found docker-compose files:"
    echo "$COMPOSE_FILES"
    echo ""
    
    # Use the main docker-compose.yml if it exists
    if [ -f "docker-compose.yml" ]; then
        COMPOSE_FILE="docker-compose.yml"
    else
        COMPOSE_FILE=$(echo "$COMPOSE_FILES" | head -1)
    fi
    
    echo "📝 Using: $COMPOSE_FILE"
    echo ""
    
    # Determine docker-compose command
    if command -v docker-compose &> /dev/null; then
        COMPOSE_CMD="docker-compose"
    elif docker compose version &> /dev/null; then
        COMPOSE_CMD="docker compose"
    else
        echo "❌ docker-compose not found!"
        exit 1
    fi
    
    echo "🛑 Stopping existing containers..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" down
    
    echo ""
    echo "📥 Pulling latest base images..."
    docker pull postgres:16-alpine
    docker pull node:20-alpine
    docker pull nginx:alpine
    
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
fi

echo ""
echo "✅ Docker containers update complete!"
echo ""
echo "📝 Useful commands:"
echo "   • View logs: docker-compose logs -f"
echo "   • Stop containers: docker-compose down"
echo "   • Restart containers: docker-compose restart"
echo "   • View all containers: docker ps -a"

