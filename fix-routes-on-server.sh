#!/bin/bash
# Run this on fs-dev to fix the route registration

echo "🔧 Fixing Route Registration on fs-dev"
echo "========================================"
echo ""

# Check if we're in the right directory
if [ ! -f "backend/src/index.ts" ]; then
    echo "❌ Error: backend/src/index.ts not found!"
    echo "   Make sure you're in the project root directory"
    exit 1
fi

echo "1. Checking current route registration..."
if grep -q 'app.use("/api/master-ai"' backend/src/index.ts; then
    echo "   ✅ Master AI route already registered"
    exit 0
else
    echo "   ❌ Master AI route NOT found - will add it"
fi

echo ""
echo "2. Finding where to insert the route..."
SCHEDULING_LINE=$(grep -n 'app.use("/api", schedulingRouter)' backend/src/index.ts | cut -d: -f1)
if [ -z "$SCHEDULING_LINE" ]; then
    echo "   ❌ Could not find schedulingRouter registration"
    exit 1
fi
echo "   Found schedulingRouter at line $SCHEDULING_LINE"

echo ""
echo "3. Checking if masterAIRouter is imported..."
if grep -q 'import.*masterAIRouter' backend/src/index.ts; then
    echo "   ✅ masterAIRouter is imported"
else
    echo "   ❌ masterAIRouter is NOT imported - need to add import first"
    echo "   Add this line near other route imports:"
    echo "   import { masterAIRouter } from \"./routes/master-ai\";"
    exit 1
fi

echo ""
echo "4. Creating backup..."
cp backend/src/index.ts backend/src/index.ts.backup
echo "   ✅ Backup created: backend/src/index.ts.backup"

echo ""
echo "5. Adding route registration..."
# Insert the route registration BEFORE schedulingRouter
sed -i "${SCHEDULING_LINE}i\\
// IMPORTANT: Mount specific routes BEFORE generic /api routes to prevent route interception\\
app.use(\"/api/master-ai\", masterAIRouter);\\
app.use(\"/api/cost-savings\", costSavingsRouter);\\
" backend/src/index.ts

echo "   ✅ Route registration added before line $SCHEDULING_LINE"

echo ""
echo "6. Verifying changes..."
if grep -q 'app.use("/api/master-ai"' backend/src/index.ts; then
    echo "   ✅ Master AI route now registered!"
    echo ""
    echo "   Route order (should show master-ai BEFORE scheduling):"
    grep -n 'app.use("/api' backend/src/index.ts | grep -E 'master-ai|scheduling' | head -3
else
    echo "   ❌ Failed to add route - check manually"
    exit 1
fi

echo ""
echo "✅ Fix complete! Now restart the backend:"
echo "   docker-compose restart backend"
