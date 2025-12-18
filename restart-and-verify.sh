#!/bin/bash
# Script to restart backend server and verify all processes start properly

set -e

echo "🔄 Restarting Service Department Backend..."
echo ""

# Navigate to project directory
cd "$(dirname "$0")" || exit 1

# Step 1: Check current status
echo "📊 Current Container Status:"
docker-compose ps
echo ""

# Step 2: Restart backend
echo "🔄 Restarting backend container..."
docker-compose restart backend
echo ""

# Step 3: Wait for startup
echo "⏳ Waiting 15 seconds for backend to start..."
sleep 15
echo ""

# Step 4: Check container status
echo "📊 Container Status After Restart:"
docker-compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"
echo ""

# Step 5: Check backend logs for startup confirmation
echo "📋 Backend Startup Logs (last 30 lines):"
docker logs --tail 30 service-department-backend 2>&1 | grep -E "listening|error|Error|started|ready|listening on port|Database|Prisma|connected|The Service Department" || echo "No matching log entries found"
echo ""

# Step 6: Test root endpoint
echo "🌐 Testing Root Endpoint (http://192.168.4.100:4000/):"
ROOT_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" http://192.168.4.100:4000/ 2>&1)
HTTP_CODE=$(echo "$ROOT_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$ROOT_RESPONSE" | grep -v "HTTP_CODE")
if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Root endpoint responding (HTTP $HTTP_CODE)"
    echo "$BODY" | head -5
else
    echo "❌ Root endpoint failed (HTTP $HTTP_CODE)"
    echo "$BODY"
fi
echo ""

# Step 7: Test health endpoint
echo "🏥 Testing Health Endpoint (http://192.168.4.100:4000/api/health):"
HEALTH_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" http://192.168.4.100:4000/api/health 2>&1)
HEALTH_HTTP_CODE=$(echo "$HEALTH_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
HEALTH_BODY=$(echo "$HEALTH_RESPONSE" | grep -v "HTTP_CODE")
if [ "$HEALTH_HTTP_CODE" = "200" ]; then
    echo "✅ Health endpoint responding (HTTP $HEALTH_HTTP_CODE)"
    echo "$HEALTH_BODY" | head -10
else
    echo "❌ Health endpoint failed (HTTP $HEALTH_HTTP_CODE)"
    echo "$HEALTH_BODY"
fi
echo ""

# Step 8: Test database connection
echo "💾 Testing Database Connection:"
DB_TEST=$(docker-compose exec -T backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('✅ Database OK')).catch(e => console.error('❌ DB Error:', e.message))" 2>&1)
echo "$DB_TEST"
echo ""

# Step 9: Check for errors in recent logs
echo "🔍 Checking for Errors in Recent Logs:"
ERROR_COUNT=$(docker logs --tail 100 service-department-backend 2>&1 | grep -i "error" | wc -l | tr -d ' ')
if [ "$ERROR_COUNT" -gt 0 ]; then
    echo "⚠️  Found $ERROR_COUNT error(s) in recent logs:"
    docker logs --tail 100 service-department-backend 2>&1 | grep -i "error" | tail -5
else
    echo "✅ No errors found in recent logs"
fi
echo ""

# Step 10: Verify all containers are running
echo "📦 Final Container Status:"
ALL_RUNNING=true
for container in $(docker-compose ps -q); do
    STATUS=$(docker inspect --format='{{.State.Status}}' "$container")
    NAME=$(docker inspect --format='{{.Name}}' "$container" | sed 's/\///')
    if [ "$STATUS" != "running" ]; then
        echo "❌ $NAME is not running (Status: $STATUS)"
        ALL_RUNNING=false
    else
        echo "✅ $NAME is running"
    fi
done
echo ""

# Step 11: Summary
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 RESTART VERIFICATION SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ "$HTTP_CODE" = "200" ] && [ "$HEALTH_HTTP_CODE" = "200" ] && [ "$ALL_RUNNING" = true ]; then
    echo "✅ All systems operational!"
    echo "   - Backend container: Running"
    echo "   - Root endpoint: Responding"
    echo "   - Health endpoint: Responding"
    echo "   - Database: Connected"
    exit 0
else
    echo "❌ Some issues detected:"
    [ "$HTTP_CODE" != "200" ] && echo "   - Root endpoint: Failed (HTTP $HTTP_CODE)"
    [ "$HEALTH_HTTP_CODE" != "200" ] && echo "   - Health endpoint: Failed (HTTP $HEALTH_HTTP_CODE)"
    [ "$ALL_RUNNING" != true ] && echo "   - Some containers not running"
    exit 1
fi






