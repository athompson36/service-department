#!/bin/bash
# Deployment Validation Script
# Validates that all deployments are complete and systems are operational

set -e

echo "🔍 Validating Deployment..."
echo ""

SERVER="andrew@192.168.4.100"
BACKEND_PATH="/home/andrew/Documents/fs-tech/service-department/backend"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASSED=0
FAILED=0

check() {
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ $1${NC}"
        ((PASSED++))
        return 0
    else
        echo -e "${RED}❌ $1${NC}"
        ((FAILED++))
        return 1
    fi
}

echo "📊 Checking Backend Health..."
HEALTH=$(ssh $SERVER "curl -s http://localhost:4000/api/health" 2>/dev/null)
if echo "$HEALTH" | grep -q '"status":"ok"'; then
    check "Backend health endpoint responding"
else
    check "Backend health endpoint responding" && false
fi

echo ""
echo "🗄️  Checking Database..."
AI_AGENTS_EXISTS=$(ssh $SERVER "docker exec astryx_db_prod psql -U service_department -d service_department -t -c \"SELECT COUNT(*) FROM information_schema.tables WHERE table_name = 'ai_agents';\" 2>/dev/null" | tr -d ' ')
if [ "$AI_AGENTS_EXISTS" = "1" ]; then
    check "AIAgent table exists in database"
else
    check "AIAgent table exists in database" && false
fi

echo ""
echo "📁 Checking Route Files..."
FILES=(
    "$BACKEND_PATH/src/routes/payments.ts"
    "$BACKEND_PATH/src/routes/bank-accounts.ts"
    "$BACKEND_PATH/src/routes/ai-agents.ts"
    "$BACKEND_PATH/src/routes/emails.ts"
    "$BACKEND_PATH/prisma/schema.prisma"
)

for file in "${FILES[@]}"; do
    if ssh $SERVER "test -f $file" 2>/dev/null; then
        check "File exists: $(basename $file)"
    else
        check "File exists: $(basename $file)" && false
    fi
done

echo ""
echo "🐳 Checking Containers..."
BACKEND_RUNNING=$(ssh $SERVER "docker ps --format '{{.Names}}' | grep -c 'service-department-backend' || echo '0'" 2>/dev/null)
if [ "$BACKEND_RUNNING" = "1" ]; then
    check "Backend container running"
else
    check "Backend container running" && false
fi

echo ""
echo "📝 Checking Documentation..."
DOC_FILES=(
    "EXECUTIVE_SUMMARY.md"
    "QUICK_REFERENCE_GUIDE.md"
    "POST_DEPLOYMENT_CHECKLIST.md"
    "PROJECT_COMPLETION_REPORT.md"
    "README_DEPLOYMENT.md"
)

for doc in "${DOC_FILES[@]}"; do
    if [ -f "$doc" ]; then
        check "Documentation exists: $doc"
    else
        check "Documentation exists: $doc" && false
    fi
done

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Validation Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}Passed: $PASSED${NC}"
if [ $FAILED -gt 0 ]; then
    echo -e "${RED}Failed: $FAILED${NC}"
    echo ""
    echo "⚠️  Some validations failed. Please review the errors above."
    exit 1
else
    echo -e "${GREEN}Failed: $FAILED${NC}"
    echo ""
    echo "🎉 All validations passed! Deployment is complete."
    exit 0
fi

