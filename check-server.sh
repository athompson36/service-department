#!/bin/bash
# Quick server status check script

echo "🔍 Checking Backend Server Status..."
echo "=================================="
echo ""

# Check if Docker is running
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed or not in PATH"
    exit 1
fi

# Check if backend container exists
echo "1. Checking Docker containers..."
if docker ps -a | grep -q "service-department-backend"; then
    echo "   ✅ Backend container exists"
    
    # Check if it's running
    if docker ps | grep -q "service-department-backend"; then
        echo "   ✅ Backend container is RUNNING"
        CONTAINER_STATUS="running"
    else
        echo "   ❌ Backend container is STOPPED"
        CONTAINER_STATUS="stopped"
    fi
else
    echo "   ❌ Backend container does not exist"
    CONTAINER_STATUS="missing"
fi

# Check database container
if docker ps | grep -q "service-department-db"; then
    echo "   ✅ Database container is RUNNING"
else
    echo "   ⚠️  Database container is not running"
fi

echo ""
echo "2. Checking port 4000..."
if lsof -i :4000 &> /dev/null || netstat -an 2>/dev/null | grep -q ":4000.*LISTEN"; then
    echo "   ✅ Port 4000 is in use (server likely running)"
else
    echo "   ❌ Port 4000 is NOT in use (server not listening)"
fi

echo ""
echo "3. Testing server connectivity..."
if curl -s --max-time 5 http://192.168.4.100:4000/ > /dev/null 2>&1; then
    echo "   ✅ Server is responding at http://192.168.4.100:4000"
    curl -s http://192.168.4.100:4000/ | head -3
else
    echo "   ❌ Server is NOT responding at http://192.168.4.100:4000"
    echo "   💡 Try: curl http://localhost:4000/ (if server is on same machine)"
fi

echo ""
echo "4. Recent backend logs (last 10 lines):"
if [ "$CONTAINER_STATUS" = "running" ]; then
    docker logs --tail 10 service-department-backend 2>/dev/null | tail -5 || echo "   ⚠️  Cannot read logs"
else
    echo "   ⚠️  Container not running, cannot read logs"
fi

echo ""
echo "=================================="
echo ""

if [ "$CONTAINER_STATUS" = "stopped" ]; then
    echo "🔧 TO START THE SERVER:"
    echo "   cd $(pwd)"
    echo "   docker-compose up -d backend"
    echo ""
elif [ "$CONTAINER_STATUS" = "missing" ]; then
    echo "🔧 TO CREATE AND START THE SERVER:"
    echo "   cd $(pwd)"
    echo "   docker-compose up -d"
    echo ""
else
    echo "✅ Server appears to be running"
    echo "   If endpoints are still showing as DOWN, try:"
    echo "   1. Reset metrics in Health Monitor page"
    echo "   2. Check backend logs: docker logs -f service-department-backend"
    echo ""
fi






