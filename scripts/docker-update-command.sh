#!/bin/bash
# One-liner command to update Docker containers on remote server
# Copy and paste this entire block after SSHing into the server

cd ~/service-departmen 2>/dev/null || cd /opt/service-departmen 2>/dev/null || cd /home/andrew/service-departmen 2>/dev/null || (echo "Please navigate to project directory" && exit 1) && \
echo "📊 Current status:" && docker ps -a && echo "" && \
echo "🛑 Stopping containers..." && (docker-compose down 2>/dev/null || docker compose down 2>/dev/null) && \
echo "📥 Pulling latest images..." && docker pull postgres:16-alpine && docker pull node:20-alpine && docker pull nginx:alpine && \
echo "🔨 Rebuilding..." && (docker-compose build --no-cache --pull 2>/dev/null || docker compose build --no-cache --pull) && \
echo "🚀 Starting containers..." && (docker-compose up -d 2>/dev/null || docker compose up -d) && \
sleep 5 && \
echo "📊 Updated status:" && (docker-compose ps 2>/dev/null || docker compose ps) && \
echo "✅ Update complete!"

