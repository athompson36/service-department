#!/bin/bash
# Run this on fs-dev to diagnose backend issues

echo "🔍 Backend Container Diagnosis"
echo "==============================="
echo ""

echo "1. Check container status:"
docker-compose ps backend
echo ""

echo "2. Check if container is running:"
docker ps | grep backend
echo ""

echo "3. Check recent logs (last 50 lines):"
docker-compose logs --tail=50 backend
echo ""

echo "4. Check for errors in logs:"
docker-compose logs backend | grep -i -E 'error|failed|crash|exit' | tail -20
echo ""

echo "5. Check if port 4000 is listening:"
netstat -tlnp | grep 4000 || ss -tlnp | grep 4000 || echo "Port 4000 not found in listening ports"
echo ""

echo "6. Try to start container if not running:"
docker-compose up -d backend
echo ""

echo "7. Wait 5 seconds and check logs again:"
sleep 5
docker-compose logs --tail=20 backend
