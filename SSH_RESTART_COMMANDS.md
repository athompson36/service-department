# SSH Restart and Test Commands

## Quick Commands to Run on Server

### 1. Navigate to Project Directory
```bash
cd /path/to/the-service-department-app
# Or find it:
find ~ -name "docker-compose.yml" -path "*/the-service-department-app/*" 2>/dev/null | head -1
```

### 2. Restart Backend
```bash
docker-compose restart backend
```

### 3. Wait for Startup (15 seconds)
```bash
sleep 15
```

### 4. Check Container Status
```bash
docker ps | grep service-department-backend
```

### 5. Check Logs
```bash
docker logs --tail 30 service-department-backend
```

Look for: `The Service Department backend listening on port 4000`

### 6. Test Root Endpoint
```bash
curl http://192.168.4.100:4000/
```

**Expected:**
```json
{"status":"ok","message":"The Service Department backend is running.","version":"1.0.0"}
```

### 7. Test Health Endpoint
```bash
curl http://192.168.4.100:4000/api/health
```

**Expected:**
```json
{"status":"ok","database":"healthy","timestamp":"..."}
```

### 8. Test Database Connection
```bash
docker-compose exec backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('✅ DB OK')).catch(e => console.error('❌ DB Error:', e.message))"
```

### 9. Check All Containers
```bash
docker-compose ps
```

### 10. Monitor Logs (Real-time)
```bash
docker logs -f service-department-backend
```
(Press Ctrl+C to exit)

## One-Line Restart and Test
```bash
cd /path/to/the-service-department-app && docker-compose restart backend && sleep 15 && echo "Testing..." && curl -s http://192.168.4.100:4000/ && echo "" && curl -s http://192.168.4.100:4000/api/health
```

## If Server Won't Start

### Check Logs for Errors:
```bash
docker logs service-department-backend --tail 100 | grep -i error
```

### Check Database:
```bash
docker-compose ps postgres
docker logs service-department-db --tail 20
```

### Full Restart (if needed):
```bash
docker-compose down backend
docker-compose up -d backend
sleep 20
docker logs --tail 30 service-department-backend
```

## Verify After Restart

1. **Container is running:**
   ```bash
   docker ps | grep backend
   ```

2. **Server responds:**
   ```bash
   curl http://192.168.4.100:4000/
   ```

3. **No rate limiting errors:**
   - Should NOT see "Too many requests"
   - Root endpoint should always work

4. **Health endpoint works:**
   ```bash
   curl http://192.168.4.100:4000/api/health
   ```

## After Successful Restart

1. **In Admin App:**
   - Go to Health Monitor page
   - Click "Reset Metrics" button
   - Wait 1-2 minutes
   - Check endpoint status

2. **Endpoints should show:**
   - Health endpoints: HEALTHY (after metrics reset)
   - Compliance scanner: Check if API key is configured
   - QuickBooks: Should be HEALTHY (was already working)






