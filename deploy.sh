#!/bin/bash

# Deployment script for The Service Department
# Deploys to fs-dev server (192.168.4.100)

set -e

SERVER="andrew@192.168.4.100"
REMOTE_DIR="~/projects/the-service-department-app"

echo "🚀 Deploying to fs-dev server..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
    echo "📝 Please edit .env and set DB_PASSWORD before continuing"
    echo "   Then run this script again."
    exit 1
fi

# Sync files to server (excluding node_modules, .git, etc.)
echo "📦 Syncing files to server..."
rsync -avz --progress \
    --exclude 'node_modules' \
    --exclude '.git' \
    --exclude 'dist' \
    --exclude '*.log' \
    --exclude '.DS_Store' \
    --exclude 'backend/node_modules' \
    --exclude 'backend/dist' \
    ./ ${SERVER}:${REMOTE_DIR}/

echo "✅ Files synced successfully!"

# SSH into server and run docker-compose commands
echo "🐳 Starting Docker services on server..."
ssh ${SERVER} << 'ENDSSH'
    cd ~/projects/the-service-department-app
    
    # Build and start services
    docker-compose down
    docker-compose build
    docker-compose up -d
    
    # Wait for database to be ready
    echo "⏳ Waiting for database to be ready..."
    sleep 5
    
    # Run migrations
    echo "🔄 Running database migrations..."
    docker-compose exec -T backend npx prisma migrate deploy || \
    docker-compose exec -T backend npx prisma migrate dev --name init
    
    # Generate Prisma client
    echo "🔧 Generating Prisma client..."
    docker-compose exec -T backend npx prisma generate
    
    echo "✅ Deployment complete!"
    echo "📊 Services status:"
    docker-compose ps
ENDSSH

echo ""
echo "🎉 Deployment complete!"
echo "🌐 Backend API: http://192.168.4.100:4000"
echo "📊 View logs: ssh ${SERVER} 'cd ${REMOTE_DIR} && docker-compose logs -f'"

