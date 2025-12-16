#!/bin/bash
# Exact commands to run on fs-dev to fix the route registration

cd ~/Documents/fs-tech/service-department || cd ~/Documents/fs-tech/the-service-department-app

echo "Step 1: Check if masterAIRouter is imported..."
if ! grep -q 'import.*masterAIRouter' backend/src/index.ts; then
    echo "Adding import..."
    # Find the line with other router imports and add masterAIRouter
    sed -i '/import { aiAgentsRouter }/a import { masterAIRouter } from "./routes/master-ai";' backend/src/index.ts
    echo "✅ Import added"
else
    echo "✅ Import already exists"
fi

echo ""
echo "Step 2: Check if costSavingsRouter is imported..."
if ! grep -q 'import.*costSavingsRouter' backend/src/index.ts; then
    echo "Adding import..."
    sed -i '/import { receiptsRouter }/a import { costSavingsRouter } from "./routes/cost-savings";' backend/src/index.ts
    echo "✅ Import added"
else
    echo "✅ Import already exists"
fi

echo ""
echo "Step 3: Finding schedulingRouter line..."
SCHED_LINE=$(grep -n 'app.use("/api", schedulingRouter)' backend/src/index.ts | cut -d: -f1)
if [ -z "$SCHED_LINE" ]; then
    echo "❌ Could not find schedulingRouter line"
    exit 1
fi
echo "Found at line $SCHED_LINE"

echo ""
echo "Step 4: Adding route registration..."
# Create backup
cp backend/src/index.ts backend/src/index.ts.backup.$(date +%Y%m%d_%H%M%S)

# Insert routes BEFORE schedulingRouter
sed -i "${SCHED_LINE}i\\
// IMPORTANT: Mount specific routes BEFORE generic /api routes\\
app.use(\"/api/master-ai\", masterAIRouter);\\
app.use(\"/api/cost-savings\", costSavingsRouter);\\
" backend/src/index.ts

echo "✅ Routes added"

echo ""
echo "Step 5: Verifying..."
grep -n 'app.use("/api' backend/src/index.ts | grep -E 'master-ai|scheduling' | head -3

echo ""
echo "✅ Fix applied! Now restart:"
echo "   docker-compose restart backend"
