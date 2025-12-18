#!/bin/bash

# Create first user via Docker container
# This script runs the create-first-user script inside the Docker container

echo "🔧 Creating first admin user via Docker..."

docker exec -it service-department-backend-1 npx ts-node scripts/create-first-user.ts










