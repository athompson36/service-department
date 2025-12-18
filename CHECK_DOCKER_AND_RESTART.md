# Check Docker and Restart Server

## Why Commands Can't Run Here

The terminal environment isn't available (`/bin/zsh ENOENT`), so we can't execute commands directly. You'll need to run these commands in your own terminal.

## Step 1: Check if Docker is Running

Open Terminal and run:

```bash
# Check if Docker is installed
docker --version

# Check if Docker daemon is running
docker ps

# If Docker isn't running, you'll see:
# "Cannot connect to the Docker daemon. Is the docker daemon running on this host?"
```

## Step 2: Start Docker Desktop (if needed)

If Docker isn't running:

### On macOS:
1. Open **Docker Desktop** from Applications
2. Wait for it to start (whale icon in menu bar should be steady)
3. Or run: `open -a Docker`

### Verify Docker is running:
```bash
docker ps
# Should show running containers or empty list (not an error)
```

## Step 3: Navigate to Project Directory

```bash
cd /Users/andrew/Documents/fs-tech/the-service-department-app
```

## Step 4: Check Current Status

```bash
# Check if containers exist
docker-compose ps

# Check Docker Compose file exists
ls -la docker-compose.yml
```

## Step 5: Start/Restart Services

### If containers don't exist:
```bash
docker-compose up -d
```

### If containers exist but are stopped:
```bash
docker-compose start
```

### If containers are running but need restart:
```bash
docker-compose restart backend
```

## Step 6: Verify Startup

```bash
# Wait a moment for startup
sleep 20

# Check container status
docker-compose ps

# Check backend logs
docker logs --tail 50 service-department-backend

# Look for: "The Service Department backend listening on port 4000"
```

## Step 7: Test Endpoints

```bash
# Test root endpoint
curl http://192.168.4.100:4000/

# Test health endpoint
curl http://192.168.4.100:4000/api/health

# Test database connection
docker-compose exec backend node -e "require('./src/lib/prisma').default.\$connect().then(() => console.log('✅ Database OK')).catch(e => console.error('❌ DB Error:', e.message))"
```

## Common Issues

### Issue: "Cannot connect to Docker daemon"
**Solution**: Start Docker Desktop application

### Issue: "docker-compose: command not found"
**Solution**: 
```bash
# Try docker compose (newer version, no hyphen)
docker compose ps

# Or install docker-compose
brew install docker-compose
```

### Issue: "No such service: backend"
**Solution**: 
```bash
# Check if docker-compose.yml exists
ls -la docker-compose.yml

# If it exists, try:
docker-compose up -d
```

### Issue: Containers keep restarting
**Solution**: Check logs for errors:
```bash
docker logs service-department-backend
docker logs service-department-db
```

## Quick Verification Script

Once Docker is running, you can use the verification script:

```bash
cd /Users/andrew/Documents/fs-tech/the-service-department-app
chmod +x restart-and-verify.sh
./restart-and-verify.sh
```

## Expected Output

After successful restart, you should see:

```
✅ Backend container: Running
✅ Root endpoint: Responding (HTTP 200)
✅ Health endpoint: Responding (HTTP 200)
✅ Database: Connected
✅ All systems operational!
```

## Next Steps After Restart

1. **Test Admin App**: Open the admin app and verify pages load
2. **Test Add Buttons**: Try adding a customer, job, etc.
3. **Test Approval**: Try approving quotes, time cards, emails
4. **Check Health Monitor**: View backend health metrics






