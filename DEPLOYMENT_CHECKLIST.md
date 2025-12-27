# Deployment Checklist

## Date: January 2025

## Pre-Deployment

- [x] All code changes completed
- [x] All linting errors resolved
- [x] Schema validated (note: Prisma CLI version mismatch, but schema is correct)
- [ ] Database migration prepared

## Required Actions

### 1. Database Migration (CRITICAL)

**AIAgent Model Migration:**

**Option A: Manual SQL (Recommended)**
```bash
ssh andrew@192.168.4.100
cd /home/andrew/Documents/fs-tech/service-department/backend

# Execute migration
docker exec -i service-department-db psql -U service_department -d service_department < <(cat <<'EOF'
CREATE TABLE IF NOT EXISTS ai_agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  model TEXT,
  default_model TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  enabled BOOLEAN NOT NULL DEFAULT true,
  context TEXT,
  max_tokens INTEGER,
  temperature DECIMAL(3,2),
  api_key_env_var TEXT,
  metadata_json JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_agents_status ON ai_agents(status);
CREATE INDEX IF NOT EXISTS idx_ai_agents_enabled ON ai_agents(enabled);
EOF
)
```

**Option B: Using Migration File**
```bash
ssh andrew@192.168.4.100
cd /home/andrew/Documents/fs-tech/service-department/backend
docker exec -i service-department-db psql -U service_department -d service_department < prisma/migrations/MANUAL_MIGRATION_AI_AGENT.md
```

### 2. Regenerate Prisma Client

```bash
ssh andrew@192.168.4.100
cd /home/andrew/Documents/fs-tech/service-department/backend
docker-compose exec backend npx prisma generate
```

### 3. Deploy Code Changes

```bash
ssh andrew@192.168.4.100
cd /home/andrew/Documents/fs-tech/service-department

# Pull latest code (if using git)
git pull origin main

# Navigate to backend
cd backend

# Install dependencies (if package.json changed)
docker-compose exec backend npm install

# Rebuild backend container
docker-compose build backend

# Restart backend
docker-compose restart backend

# Wait for startup
sleep 10
```

### 4. Verify Deployment

```bash
# Check container status
docker ps | grep service-department-backend

# Check health endpoint
curl http://localhost:4000/health

# Check logs
docker-compose logs --tail=50 backend
```

### 5. Test New Endpoints

```bash
# Test Payments
curl -H "Authorization: Bearer YOUR_API_KEY" http://localhost:4000/api/payments

# Test Bank Accounts POST
curl -X POST -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Account","institutionName":"Test Bank"}' \
  http://localhost:4000/api/bank-accounts

# Test AI Agents
curl -H "Authorization: Bearer YOUR_API_KEY" http://localhost:4000/api/ai-agents

# Test Emails with folder
curl -H "Authorization: Bearer YOUR_API_KEY" "http://localhost:4000/api/emails?folder=inbox"
```

## Files Changed (Need Deployment)

### Backend Files
1. `backend/src/routes/payments.ts` - Added generic CRUD routes
2. `backend/src/routes/bank-accounts.ts` - Added direct POST endpoint
3. `backend/src/routes/ai-agents.ts` - Added CRUD for custom agents
4. `backend/src/routes/emails.ts` - Added folder parameter support
5. `backend/prisma/schema.prisma` - Added AIAgent model

### Frontend Files
1. `admin-app-MacOS/ServiceDepartmentAdmin/Services/APIService.swift`
   - Added `deleteEmployee(id:)`
   - Added `createSupplier(data:)`
   - Added `updateSupplier(id:data:)`
   - Added `deleteSupplier(id:)`

## Post-Deployment Verification

- [ ] All containers running
- [ ] Health endpoint returns 200
- [ ] No errors in logs
- [ ] Payments endpoints working
- [ ] Bank Accounts POST working
- [ ] AI Agents CRUD working
- [ ] Emails folder parameter working
- [ ] Frontend can connect to backend
- [ ] All new endpoints return expected responses

## Rollback Plan

If issues occur:

1. **Code Rollback:**
   ```bash
   git checkout HEAD~1
   docker-compose build backend
   docker-compose restart backend
   ```

2. **Database Rollback (if needed):**
   ```sql
   DROP TABLE IF EXISTS ai_agents;
   ```

## Notes

- Database migration is required before backend can use AIAgent model
- All other endpoints work without migration
- Frontend changes are local and don't require deployment
- Test thoroughly before marking deployment complete

---

**Status:** Ready for deployment after database migration

