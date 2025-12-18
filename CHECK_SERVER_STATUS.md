# Server Status Check Guide

## Quick Checks

### 1. Check if Backend Container is Running
```bash
docker ps | grep service-department-backend
```

Or:
```bash
docker-compose ps backend
```

### 2. Check if Port 4000 is Listening
```bash
lsof -i :4000
# or
netstat -an | grep 4000
```

### 3. Test Server Connectivity
```bash
curl http://192.168.4.100:4000/
# Should return: {"status":"ok","message":"The Service Department backend is running.","version":"1.0.0"}
```

### 4. Check Server Logs
```bash
docker logs service-department-backend --tail 100
# or
docker-compose logs backend --tail 100
```

### 5. Check Database Connection
```bash
docker ps | grep postgres
# Check if database container is running
```

## Common Issues

### Server Not Starting

1. **Port Already in Use**
   - Error: `EADDRINUSE: address already in use :::4000`
   - Fix: Kill process using port 4000 or change PORT in .env

2. **Database Connection Failed**
   - Error: `ECONNREFUSED` or database connection timeout
   - Fix: Ensure postgres container is running and DATABASE_URL is correct

3. **Missing Environment Variables**
   - Error: `DATABASE_URL is required`
   - Fix: Check `backend/.env` file exists and has required variables

4. **Out of Memory**
   - Error: `JavaScript heap out of memory`
   - Fix: Increase Node.js memory limit or reduce load

### Server Running But Not Responding

1. **Check Firewall/Network**
   - Ensure port 4000 is accessible from your network
   - Check if 192.168.4.100 is the correct IP

2. **Check Container Health**
   ```bash
   docker inspect service-department-backend | grep -A 10 Health
   ```

3. **Check for Crashes**
   ```bash
   docker logs service-department-backend --tail 200 | grep -i error
   ```

## Restart Server

### If Using Docker Compose:
```bash
cd /Users/andrew/Documents/fs-tech/the-service-department-app
docker-compose restart backend
```

### If Container is Stopped:
```bash
docker-compose up -d backend
```

### Full Restart (if needed):
```bash
docker-compose down backend
docker-compose up -d backend
```

## Check Server Health Endpoint

Once server is running, test health:
```bash
curl http://192.168.4.100:4000/api/health
```

Should return:
```json
{
  "status": "ok",
  "database": "healthy",
  "timestamp": "..."
}
```

## Debug Steps

1. **Check all containers:**
   ```bash
   docker-compose ps
   ```

2. **View recent logs:**
   ```bash
   docker-compose logs --tail 50 backend
   ```

3. **Check environment:**
   ```bash
   docker-compose exec backend env | grep -E "DATABASE_URL|PORT|NODE_ENV"
   ```

4. **Test database connection from container:**
   ```bash
   docker-compose exec backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('DB OK')).catch(e => console.error('DB Error:', e))"
   ```

## If Server is Down

1. **Start the server:**
   ```bash
   cd /Users/andrew/Documents/fs-tech/the-service-department-app
   docker-compose up -d backend
   ```

2. **Wait 10-15 seconds for startup**

3. **Check logs for errors:**
   ```bash
   docker-compose logs -f backend
   ```

4. **If errors persist, check:**
   - Database is running: `docker-compose ps postgres`
   - Environment variables are set: `docker-compose exec backend env`
   - Port is available: `lsof -i :4000`






