# Server Diagnostic Guide

## Quick Check

Run this script to check server status:
```bash
./check-server.sh
```

## Manual Checks

### 1. Check if Backend Container is Running
```bash
docker ps | grep service-department-backend
```

**If container is NOT running**, start it:
```bash
cd /Users/andrew/Documents/fs-tech/the-service-department-app
docker-compose up -d backend
```

### 2. Check Server Logs
```bash
docker logs --tail 50 service-department-backend
```

Look for:
- `The Service Department backend listening on port 4000` ✅ (server started)
- `ECONNREFUSED` ❌ (database connection failed)
- `EADDRINUSE` ❌ (port already in use)
- `Error:` ❌ (any errors)

### 3. Test Server Response
```bash
curl http://192.168.4.100:4000/
```

**Expected response:**
```json
{
  "status": "ok",
  "message": "The Service Department backend is running.",
  "version": "1.0.0"
}
```

**If no response:**
- Server is down or not accessible
- Check firewall/network settings
- Verify IP address (192.168.4.100)

### 4. Check Database
```bash
docker ps | grep service-department-db
```

**If database is not running:**
```bash
docker-compose up -d postgres
```

## Common Issues & Fixes

### Issue: Container Stopped
**Symptoms:** Container exists but not running
**Fix:**
```bash
docker-compose restart backend
# or
docker-compose up -d backend
```

### Issue: Port Already in Use
**Symptoms:** `EADDRINUSE: address already in use :::4000`
**Fix:**
```bash
# Find what's using port 4000
lsof -i :4000
# Kill the process or change PORT in backend/.env
```

### Issue: Database Connection Failed
**Symptoms:** `ECONNREFUSED` or database errors in logs
**Fix:**
```bash
# Ensure database is running
docker-compose up -d postgres
# Wait 10 seconds, then restart backend
docker-compose restart backend
```

### Issue: Missing Environment Variables
**Symptoms:** `DATABASE_URL is required` or similar
**Fix:**
```bash
# Check if .env file exists
ls -la backend/.env
# If missing, create it with required variables
```

### Issue: Out of Memory
**Symptoms:** `JavaScript heap out of memory`
**Fix:**
- Restart the container (clears memory)
- Check memory usage: `docker stats service-department-backend`
- Consider increasing container memory limits

## Restart Server

### Quick Restart:
```bash
docker-compose restart backend
```

### Full Restart (if issues persist):
```bash
docker-compose down backend
docker-compose up -d backend
```

### Restart Everything:
```bash
docker-compose down
docker-compose up -d
```

## Verify Server is Working

After restart, verify:
```bash
# 1. Check container is running
docker ps | grep service-department-backend

# 2. Check logs for startup message
docker logs service-department-backend | grep "listening on port"

# 3. Test health endpoint
curl http://192.168.4.100:4000/api/health

# 4. Test from admin app
# Open Health Monitor page and check status
```

## If Server Won't Start

1. **Check logs for errors:**
   ```bash
   docker logs service-department-backend --tail 100
   ```

2. **Check database:**
   ```bash
   docker logs service-department-db --tail 50
   ```

3. **Verify environment:**
   ```bash
   docker-compose exec backend env | grep -E "DATABASE_URL|PORT"
   ```

4. **Check Docker resources:**
   ```bash
   docker stats --no-stream
   ```

## Next Steps After Server is Running

1. **Reset health metrics** (if endpoints still show DOWN):
   - Use "Reset Metrics" button in Health Monitor page
   - Or: `curl -X POST http://192.168.4.100:4000/api/health/reset-metrics -H "Authorization: Bearer YOUR_API_KEY"`

2. **Monitor logs:**
   ```bash
   docker logs -f service-department-backend
   ```

3. **Check health status:**
   - Open Health Monitor in admin app
   - Wait 1-2 minutes for new metrics
   - Verify endpoints show correct status






