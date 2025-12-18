#!/bin/bash
# Script to restart backend and test connections

echo "🔄 Restarting Backend Server..."
echo "=================================="
echo ""

# Navigate to project directory (adjust path if needed)
cd /path/to/the-service-department-app || cd ~/the-service-department-app || cd /home/andrew/the-service-department-app

# Check if docker-compose.yml exists
if [ ! -f "docker-compose.yml" ]; then
    echo "❌ docker-compose.yml not found in current directory"
    echo "   Current directory: $(pwd)"
    echo "   Please navigate to the project directory first"
    exit 1
fi

echo "1. Stopping backend container..."
docker-compose stop backend

echo ""
echo "2. Starting backend container..."
docker-compose up -d backend

echo ""
echo "3. Waiting for server to start (15 seconds)..."
sleep 15

echo ""
echo "4. Checking container status..."
docker ps | grep service-department-backend

echo ""
echo "5. Checking server logs (last 20 lines)..."
docker logs --tail 20 service-department-backend

echo ""
echo "6. Testing root endpoint..."
curl -s http://192.168.4.100:4000/ | head -3
if [ $? -eq 0 ]; then
    echo "   ✅ Root endpoint responding"
else
    echo "   ❌ Root endpoint not responding"
fi

echo ""
echo "7. Testing health endpoint..."
curl -s http://192.168.4.100:4000/api/health | head -3
if [ $? -eq 0 ]; then
    echo "   ✅ Health endpoint responding"
else
    echo "   ❌ Health endpoint not responding"
fi

echo ""
echo "8. Checking database connection..."
docker-compose exec -T backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('✅ Database connected')).catch(e => console.error('❌ Database error:', e.message))" 2>/dev/null || echo "   ⚠️  Could not test database connection"

echo ""
echo "=================================="
echo "✅ Restart complete!"
echo ""
echo "Next steps:"
echo "1. Reset metrics in Health Monitor page"
echo "2. Wait 1-2 minutes for new metrics"
echo "3. Check endpoint status"






