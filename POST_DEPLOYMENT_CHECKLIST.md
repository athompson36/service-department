# Post-Deployment Checklist

## Date: December 26, 2025

## ✅ Deployment Complete

All backend changes have been successfully deployed. Use this checklist to verify everything is working correctly.

---

## Quick Health Check

```bash
# Check backend health
curl http://192.168.4.100:4000/api/health

# Expected response:
# {"status":"ok","database":"healthy","timestamp":"..."}
```

---

## Database Verification

### ✅ AIAgent Table
```bash
ssh andrew@192.168.4.100
docker exec astryx_db_prod psql -U service_department -d service_department -c "SELECT table_name FROM information_schema.tables WHERE table_name = 'ai_agents';"
```

**Expected:** `ai_agents` table should be listed

### ✅ Table Structure
```bash
docker exec astryx_db_prod psql -U service_department -d service_department -c "SELECT column_name FROM information_schema.columns WHERE table_name = 'ai_agents' ORDER BY ordinal_position;"
```

**Expected:** 14 columns should be listed

---

## Backend Verification

### ✅ Container Status
```bash
ssh andrew@192.168.4.100
docker ps | grep service-department-backend
```

**Expected:** Container should be running

### ✅ Logs Check
```bash
docker logs --tail=50 service-department-backend | grep -E 'listening|error|Error'
```

**Expected:** Should see "listening on port 4000" and no critical errors

### ✅ Routes Registered
```bash
docker logs service-department-backend 2>&1 | grep "Total routes registered"
```

**Expected:** Should show "Total routes registered: 75"

---

## Endpoint Testing

### Prerequisites

**Get API Key:**
```bash
ssh andrew@192.168.4.100
docker exec -it service-department-backend npx ts-node scripts/generate-api-key.ts rod@servicedepartment.com
```

**Or use test key:**
```
tsd_b2c00025b35348a0b62bb2b85521aecfa8a1c93c95a7106612244a18f79f5349
```

### Test Payments Endpoint

```bash
export API_KEY="your-api-key-here"

# Test GET /api/payments
curl -H "x-api-key: $API_KEY" \
  http://192.168.4.100:4000/api/payments

# Expected: List of payments (may be empty array)
```

### Test AI Agents Endpoint

```bash
# Test GET /api/ai-agents
curl -H "x-api-key: $API_KEY" \
  http://192.168.4.100:4000/api/ai-agents

# Expected: List of predefined + custom agents
```

### Test Bank Accounts POST

```bash
# Test POST /api/bank-accounts
curl -X POST \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Account",
    "institutionName": "Test Bank",
    "accountType": "checking"
  }' \
  http://192.168.4.100:4000/api/bank-accounts

# Expected: Created bank account object
```

### Test Emails with Folder

```bash
# Test GET /api/emails?folder=inbox
curl -H "x-api-key: $API_KEY" \
  "http://192.168.4.100:4000/api/emails?folder=inbox"

# Expected: List of inbox emails
```

---

## Frontend Integration

### ✅ APIService.swift Functions

Verify these functions exist in `admin-app-MacOS/ServiceDepartmentAdmin/Services/APIService.swift`:

- [x] `deleteEmployee(id:)` - Delete employee
- [x] `createSupplier(data:)` - Create supplier
- [x] `updateSupplier(id:data:)` - Update supplier
- [x] `deleteSupplier(id:)` - Delete supplier

**Note:** Payments, Bank Accounts, AI Agents, and Emails functions were already present.

### Test Frontend Connection

1. **Build and run the admin app**
2. **Test each feature:**
   - Delete an employee
   - Create/update/delete a supplier
   - View payments list
   - Create a bank account
   - View AI agents
   - Filter emails by folder

---

## Common Issues & Solutions

### Issue: 404 Not Found

**Symptom:** Endpoint returns 404

**Solution:**
```bash
# Check if route is registered
docker logs service-department-backend | grep "payments\|ai-agents"

# Restart backend
docker restart service-department-backend
```

### Issue: 401 Unauthorized

**Symptom:** Endpoint returns 401

**Solution:**
- Verify API key is correct
- Check API key is active in database
- Ensure header format is correct: `x-api-key: YOUR_KEY` or `Authorization: Bearer YOUR_KEY`

### Issue: 500 Internal Server Error

**Symptom:** Endpoint returns 500

**Solution:**
```bash
# Check logs for error details
docker logs --tail=100 service-department-backend | grep -A 10 "Error"

# Check database connection
curl http://192.168.4.100:4000/api/health
```

### Issue: Database Connection Error

**Symptom:** Health endpoint shows database as unhealthy

**Solution:**
```bash
# Check database container
docker ps | grep postgres

# Check database connection from backend
docker exec service-department-backend npx prisma db pull
```

---

## Performance Checks

### Response Times

```bash
# Test response time
time curl -H "x-api-key: $API_KEY" \
  http://192.168.4.100:4000/api/payments
```

**Expected:** Response time < 1 second for most endpoints

### Database Queries

```bash
# Check for slow queries in logs
docker logs service-department-backend | grep -i "slow\|timeout"
```

---

## Monitoring

### Check Logs Regularly

```bash
# Recent errors
docker logs --tail=100 service-department-backend | grep -i error

# Recent warnings
docker logs --tail=100 service-department-backend | grep -i warn
```

### Monitor Health Endpoint

```bash
# Set up monitoring (example)
watch -n 30 'curl -s http://192.168.4.100:4000/api/health'
```

---

## Rollback Plan

If critical issues are found:

### Code Rollback
```bash
ssh andrew@192.168.4.100
cd /home/andrew/Documents/fs-tech/service-department
git checkout HEAD~1 backend/src/routes/
docker restart service-department-backend
```

### Database Rollback (if needed)
```sql
DROP TABLE IF EXISTS ai_agents;
```

---

## Success Criteria

✅ All endpoints return expected responses  
✅ No errors in logs  
✅ Frontend can connect to all endpoints  
✅ Response times are acceptable  
✅ Database queries are efficient  

---

## Next Steps

1. ✅ **Deployment Complete** - All code deployed
2. ⏳ **Testing** - Test all endpoints with authentication
3. ⏳ **Frontend Integration** - Verify frontend works with new endpoints
4. ⏳ **Monitoring** - Watch logs for any issues
5. ⏳ **Documentation** - Update API docs if needed

---

**Status:** ✅ **DEPLOYMENT COMPLETE - READY FOR TESTING**

**Last Updated:** December 26, 2025

