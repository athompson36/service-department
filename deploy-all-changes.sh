#!/bin/bash
# Deploy All Backend Changes to Server
# This script migrates database, deploys code, and restarts services

set -e

SERVER="andrew@192.168.4.100"
BACKEND_PATH="/home/andrew/Documents/fs-tech/service-department/backend"
PROJECT_PATH="/home/andrew/Documents/fs-tech/service-department"

echo "🚀 Starting deployment to server..."

# Step 1: Run database migration for AIAgent
echo ""
echo "📊 Step 1: Running database migration for AIAgent model..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend

echo "Creating AIAgent table..."
docker exec -i service-department-db psql -U service_department -d service_department <<'EOF'
CREATE TABLE IF NOT EXISTS "ai_agents" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "model" TEXT,
    "default_model" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "context" TEXT,
    "max_tokens" INTEGER,
    "temperature" DECIMAL(3,2),
    "api_key_env_var" TEXT,
    "metadata_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_agents_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ai_agents_status_idx" ON "ai_agents"("status");
CREATE INDEX IF NOT EXISTS "ai_agents_enabled_idx" ON "ai_agents"("enabled");
EOF

echo "✅ Database migration complete"
ENDSSH

# Step 2: Pull latest code (if using git)
echo ""
echo "📥 Step 2: Pulling latest code..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department
if [ -d .git ]; then
    echo "Pulling latest code from git..."
    git pull origin main || echo "Git pull failed or not a git repo, continuing..."
else
    echo "Not a git repository, skipping git pull"
fi
ENDSSH

# Step 3: Regenerate Prisma client
echo ""
echo "🔧 Step 3: Regenerating Prisma client..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend
echo "Regenerating Prisma client..."
docker-compose exec backend npx prisma generate || echo "Prisma generate failed, trying alternative..."
docker-compose exec backend npm run db:generate || echo "Alternative generate failed"
echo "✅ Prisma client regenerated"
ENDSSH

# Step 4: Install dependencies (if needed)
echo ""
echo "📦 Step 4: Installing dependencies..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend
echo "Installing dependencies..."
docker-compose exec backend npm install || echo "npm install failed or no changes"
ENDSSH

# Step 5: Rebuild backend container
echo ""
echo "🔨 Step 5: Rebuilding backend container..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend
echo "Rebuilding backend container..."
docker-compose build backend
echo "✅ Backend container rebuilt"
ENDSSH

# Step 6: Restart backend
echo ""
echo "🔄 Step 6: Restarting backend..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend
echo "Restarting backend container..."
docker-compose restart backend
echo "Waiting for backend to start..."
sleep 15
echo "✅ Backend restarted"
ENDSSH

# Step 7: Verify deployment
echo ""
echo "✅ Step 7: Verifying deployment..."
ssh $SERVER <<'ENDSSH'
cd /home/andrew/Documents/fs-tech/service-department/backend

echo "Checking container status..."
docker ps | grep service-department-backend || echo "⚠️  Backend container not found"

echo ""
echo "Checking health endpoint..."
curl -s http://localhost:4000/health | head -20 || echo "⚠️  Health check failed"

echo ""
echo "Checking backend logs (last 20 lines)..."
docker-compose logs --tail=20 backend | tail -20

echo ""
echo "✅ Verification complete"
ENDSSH

echo ""
echo "🎉 Deployment complete!"
echo ""
echo "Next steps:"
echo "1. Test new endpoints:"
echo "   - GET /api/payments"
echo "   - POST /api/bank-accounts"
echo "   - GET /api/ai-agents"
echo "   - GET /api/emails?folder=inbox"
echo ""
echo "2. Verify database migration:"
echo "   ssh $SERVER 'docker exec -it service-department-db psql -U service_department -d service_department -c \"SELECT table_name FROM information_schema.tables WHERE table_name = '\''ai_agents'\'';\"'"

