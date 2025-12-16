#!/bin/bash
# Run this on fs-dev to verify routes are set up correctly

echo "🔍 Verifying Routes on Server"
echo "=============================="
echo ""

echo "1. Checking if master-ai.ts exists:"
if [ -f "backend/src/routes/master-ai.ts" ]; then
    echo "   ✅ File exists"
    echo "   Checking route definition..."
    if grep -q "masterAIRouter.post('/chat/stream'" backend/src/routes/master-ai.ts; then
        echo "   ✅ POST /chat/stream route found"
    else
        echo "   ❌ POST /chat/stream route NOT found"
    fi
    if grep -q "masterAIRouter.get('/test'" backend/src/routes/master-ai.ts; then
        echo "   ✅ GET /test route found"
    else
        echo "   ❌ GET /test route NOT found"
    fi
else
    echo "   ❌ File does NOT exist!"
fi
echo ""

echo "2. Checking if router is exported:"
if grep -q "export const masterAIRouter" backend/src/routes/master-ai.ts; then
    echo "   ✅ Router is exported"
else
    echo "   ❌ Router is NOT exported"
fi
echo ""

echo "3. Checking if router is imported in index.ts:"
if grep -q "import.*masterAIRouter" backend/src/index.ts; then
    echo "   ✅ Router is imported"
    grep "import.*masterAIRouter" backend/src/index.ts
else
    echo "   ❌ Router is NOT imported"
fi
echo ""

echo "4. Checking route registration in index.ts:"
if grep -q 'app.use("/api/master-ai"' backend/src/index.ts; then
    echo "   ✅ Route is registered"
    echo "   Registration line:"
    grep -n 'app.use("/api/master-ai"' backend/src/index.ts
else
    echo "   ❌ Route is NOT registered"
fi
echo ""

echo "5. Checking route registration ORDER:"
echo "   Routes registered at /api (should be AFTER /api/master-ai):"
grep -n 'app.use("/api' backend/src/index.ts | grep -E 'master-ai|scheduling|billing' | head -5
echo ""

echo "6. Checking if Docker container is running:"
if docker-compose ps backend | grep -q "Up"; then
    echo "   ✅ Container is running"
else
    echo "   ❌ Container is NOT running"
fi
echo ""

echo "7. Recent logs (last 30 lines):"
docker-compose logs --tail=30 backend | grep -i -E 'master|route|error|listening' | tail -10
echo ""

echo "✅ Verification complete!"
