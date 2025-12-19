#!/bin/bash
# Update Docker containers on 192.168.4.100
# Run this from fs-dev server

REMOTE_HOST="andrew@192.168.4.100"
PROJECT_PATHS=(
    "/home/andrew/Documents/fs-tech/service-department"
    "/home/andrew/Documents/fs-tech/service-departmen"
    "/home/andrew/service-department"
    "/home/andrew/service-departmen"
    "~/Documents/fs-tech/service-department"
    "~/Documents/fs-tech/service-departmen"
)

echo "🔍 Finding project directory on $REMOTE_HOST..."

# Try to find the project directory
FOUND_PATH=""
for path in "${PROJECT_PATHS[@]}"; do
    if ssh "$REMOTE_HOST" "test -d $path && test -f $path/docker-compose.yml" 2>/dev/null; then
        FOUND_PATH="$path"
        echo "✅ Found project at: $FOUND_PATH"
        break
    fi
done

if [ -z "$FOUND_PATH" ]; then
    echo "⚠️  Project directory not found in expected locations"
    echo "🔍 Searching for docker-compose files..."
    ssh "$REMOTE_HOST" 'find ~ /home -maxdepth 5 -name "docker-compose.yml" 2>/dev/null | head -3'
    echo ""
    read -p "Enter the project path manually: " FOUND_PATH
fi

if [ -z "$FOUND_PATH" ]; then
    echo "❌ No project path specified. Exiting."
    exit 1
fi

echo ""
echo "📊 Current Docker status:"
ssh "$REMOTE_HOST" "cd $FOUND_PATH && docker ps -a"

echo ""
echo "🛑 Stopping containers..."
ssh "$REMOTE_HOST" "cd $FOUND_PATH && (docker-compose down 2>/dev/null || docker compose down 2>/dev/null)"

echo ""
echo "📥 Pulling latest base images..."
ssh "$REMOTE_HOST" "docker pull postgres:16-alpine && docker pull node:20-alpine && docker pull nginx:alpine"

echo ""
echo "🔨 Rebuilding containers..."
ssh "$REMOTE_HOST" "cd $FOUND_PATH && (docker-compose build --no-cache --pull 2>/dev/null || docker compose build --no-cache --pull)"

echo ""
echo "🚀 Starting updated containers..."
ssh "$REMOTE_HOST" "cd $FOUND_PATH && (docker-compose up -d 2>/dev/null || docker compose up -d)"

echo ""
echo "⏳ Waiting for services to start..."
sleep 5

echo ""
echo "📊 Updated container status:"
ssh "$REMOTE_HOST" "cd $FOUND_PATH && (docker-compose ps 2>/dev/null || docker compose ps)"

echo ""
echo "✅ Docker containers updated successfully!"

