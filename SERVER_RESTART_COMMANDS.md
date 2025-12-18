# Server Restart and Verification Commands

## Quick Restart Script

Run this script to restart and verify everything:

```bash
cd /Users/andrew/Documents/fs-tech/the-service-department-app
./restart-and-verify.sh
```

## Manual Commands

If you prefer to run commands manually:

### 1. Check Current Status
```bash
docker-compose ps
```

### 2. Restart Backend
```bash
docker-compose restart backend
```

### 3. Wait for Startup
```bash
sleep 15
```

### 4. Check Container Status
```bash
docker-compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"
```

### 5. Check Backend Logs
```bash
docker logs --tail 50 service-department-backend | grep -E "listening|error|Error|started|ready"
```

### 6. Test Root Endpoint
```bash
curl -v http://192.168.4.100:4000/
```

### 7. Test Health Endpoint
```bash
curl -v http://192.168.4.100:4000/api/health
```

### 8. Test Database Connection
```bash
docker-compose exec backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('✅ Database OK')).catch(e => console.error('❌ DB Error:', e.message))"
```

### 9. Check All Logs for Errors
```bash
docker logs --tail 100 service-department-backend 2>&1 | grep -i error
```

## What to Look For

### ✅ Success Indicators:
- Container status shows "Up" and port mapping `0.0.0.0:4000->4000/tcp`
- Logs show: `The Service Department backend listening on port 4000`
- Root endpoint returns: `{"status":"ok","message":"The Service Department backend is running."}`
- Health endpoint returns: `{"status":"ok","database":"healthy",...}`
- Database test shows: `✅ Database OK`
- No errors in logs

### ❌ Failure Indicators:
- Container status shows "Exited" or "Restarting"
- Logs show errors or exceptions
- Endpoints return 500 or connection refused
- Database connection fails

## After Successful Restart

1. **Test Admin App**: Open admin app and verify pages load
2. **Test Add Buttons**: Try adding a customer, job, etc.
3. **Test Approval**: Try approving a quote or time card
4. **Check Health Monitor**: View health metrics in admin app

## Troubleshooting

### If Backend Won't Start:
```bash
# Check full logs
docker logs service-department-backend

# Check for port conflicts
lsof -i :4000

# Restart all services
docker-compose down
docker-compose up -d
```

### If Database Connection Fails:
```bash
# Check database container
docker-compose ps postgres

# Check database logs
docker logs service-department-db

# Test database directly
docker-compose exec postgres psql -U service_department -d service_department -c "SELECT 1;"
```






