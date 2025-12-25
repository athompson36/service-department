#!/bin/bash
# Verify Remote Server Health
# Usage: ./scripts/verify-server-health.sh

SERVER="andrew@192.168.4.100"

echo "🏥 Checking server health at ${SERVER}..."

ssh "${SERVER}" << 'ENDSSH'
echo "📊 Container Status:"
echo "==================="
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Health}}" | grep -E "service-department|NAMES" || docker ps

echo ""
echo "🔍 Backend Container Details:"
echo "============================="
if docker ps | grep -q "service-department-backend"; then
    docker inspect service-department-backend --format='{{.State.Status}}' | xargs echo "Status:"
    docker inspect service-department-backend --format='{{.State.Health.Status}}' | xargs echo "Health:"
else
    echo "❌ Backend container not found!"
fi

echo ""
echo "🏥 Health Endpoint Check:"
echo "========================="
if curl -f -s http://localhost:4000/health > /dev/null 2>&1; then
    echo "✅ Health endpoint responding"
    curl -s http://localhost:4000/health | head -5
else
    echo "❌ Health endpoint not responding"
fi

echo ""
echo "📋 Recent Backend Logs (last 10 lines):"
echo "======================================"
docker logs service-department-backend --tail 10 2>&1 || echo "Could not retrieve logs"

echo ""
echo "💾 Database Container:"
echo "====================="
if docker ps | grep -q "service-department-db"; then
    echo "✅ Database container is running"
    docker exec service-department-db pg_isready -U service_department 2>&1 || echo "⚠️  Database not ready"
else
    echo "❌ Database container not found!"
fi
ENDSSH

echo ""
echo "✅ Health check complete!"


