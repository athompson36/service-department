#!/bin/bash
# One-liner to fix route registration on fs-dev
# Run this from the project root on fs-dev

# Backup
cp backend/src/index.ts backend/src/index.ts.backup

# Add imports if missing
grep -q 'import.*masterAIRouter' backend/src/index.ts || sed -i '/import { aiAgentsRouter }/a import { masterAIRouter } from "./routes/master-ai";' backend/src/index.ts
grep -q 'import.*costSavingsRouter' backend/src/index.ts || sed -i '/import { receiptsRouter }/a import { costSavingsRouter } from "./routes/cost-savings";' backend/src/index.ts

# Find schedulingRouter line and insert routes before it
SCHED_LINE=$(grep -n 'app.use("/api", schedulingRouter)' backend/src/index.ts | cut -d: -f1)
sed -i "${SCHED_LINE}i\\
// IMPORTANT: Mount specific routes BEFORE generic /api routes\\
app.use(\"/api/master-ai\", masterAIRouter);\\
app.use(\"/api/cost-savings\", costSavingsRouter);\\
" backend/src/index.ts

echo "✅ Routes added! Verify with:"
echo "   grep -n 'app.use(\"/api' backend/src/index.ts | grep -E 'master-ai|scheduling'"
echo ""
echo "Then restart: docker-compose restart backend"
