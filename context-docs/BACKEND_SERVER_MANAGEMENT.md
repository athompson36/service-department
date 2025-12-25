# Backend Server Management Guide

## ⚠️ CRITICAL REMINDER

**ALWAYS update and verify the backend server after making ANY code or database changes!**

This file is saved as context to remind you to:
1. Deploy changes to `andrew@192.168.4.100`
2. Verify containers are running and healthy
3. Check logs for errors
4. Test health endpoints

## Quick Deployment Scripts

Use these scripts for automated deployment:

```bash
# Auto-deploy (recommended - detects changes automatically)
./scripts/auto-deploy-backend.sh --once    # Deploy once
./scripts/auto-deploy-backend.sh --watch   # Watch for changes and auto-deploy

# Manual deployment
./scripts/deploy-to-server.sh

# Verify server health
./scripts/verify-server-health.sh

# Setup git hooks for automatic deployment
./scripts/setup-auto-deploy.sh
```

See `AUTO_DEPLOY_SETUP.md` for complete auto-deploy documentation.

## SSH Access

**Server**: `andrew@192.168.4.100`

```bash
ssh andrew@192.168.4.100
```

## Container Health Check

### Check All Containers Status

```bash
# SSH into server
ssh andrew@192.168.4.100

# Check Docker containers status
docker ps -a

# Check container health (if healthcheck configured)
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Health}}"

# View container logs
docker-compose logs -f

# Check specific service logs
docker-compose logs -f backend
docker-compose logs -f database
```

### Verify Services Are Running

```bash
# Check if containers are running
docker ps | grep -E "backend|database|postgres"

# Check container resource usage
docker stats --no-stream

# Test backend health endpoint
curl http://localhost:4000/health
curl http://localhost:4000/api/health
```

## Backend Code Updates

### Standard Deployment Procedure

**⚠️ IMPORTANT: Always follow these steps when making backend code/database changes:**

1. **SSH into server**
   ```bash
   ssh andrew@192.168.4.100
   cd /path/to/service-department/backend
   ```

2. **Pull latest code** (if using git)
   ```bash
   git pull origin main
   ```

3. **Install dependencies** (if package.json changed)
   ```bash
   npm install
   ```

4. **Run database migrations** (if schema changed)
   ```bash
   # Check migration status
   npm run db:migrate:deploy
   
   # OR sync schema directly (if using db push)
   npm run db:push
   ```

5. **Rebuild and restart containers**
   ```bash
   # Rebuild backend container
   docker-compose build backend
   
   # Restart backend service
   docker-compose up -d backend
   
   # OR restart all services
   docker-compose restart
   ```

6. **Verify container is healthy**
   ```bash
   # Wait a few seconds for container to start
   sleep 5
   
   # Check container status
   docker ps | grep backend
   
   # Check container logs for errors
   docker-compose logs --tail=50 backend
   
   # Test health endpoint
   curl http://localhost:4000/health
   curl http://localhost:4000/api/health
   
   # Test API endpoint (requires auth)
   curl -H "Authorization: Bearer <token>" http://localhost:4000/api/v1/jobs
   ```

7. **Monitor for errors**
   ```bash
   # Watch logs in real-time
   docker-compose logs -f backend
   
   # Check for error patterns
   docker-compose logs backend | grep -i error
   ```

## Database Management

### Database Schema Updates

**When Prisma schema changes:**

1. **Generate Prisma Client**
   ```bash
   ssh andrew@192.168.4.100
   cd /path/to/service-department/backend
   npm run db:generate
   ```

2. **Apply migrations**
   ```bash
   # Check migration status
   npm run db:migrate:status
   
   # Apply pending migrations
   npm run db:migrate:deploy
   
   # OR push schema directly (development)
   npm run db:push
   ```

3. **Verify database connection**
   ```bash
   # Test database connection from container
   docker-compose exec backend npm run db:studio
   
   # OR check database directly
   docker-compose exec database psql -U postgres -d servicedepartment -c "\dt"
   ```

### Database Sync (Emergency)

If database schema is out of sync:

```bash
ssh andrew@192.168.4.100
cd /path/to/service-department/backend

# Sync database schema (WARNING: may cause data loss)
npm run db:sync

# OR use API endpoint (if available)
curl -X POST http://localhost:4000/api/v1/database-utilities/sync-schema \
  -H "Authorization: Bearer <admin-token>"
```

## Container Management

### Restart Services

```bash
# Restart specific service
docker-compose restart backend

# Restart all services
docker-compose restart

# Stop and start (clean restart)
docker-compose down
docker-compose up -d
```

### View Container Details

```bash
# Inspect container
docker inspect <container-name>

# View container environment variables
docker-compose exec backend env

# Check container resource limits
docker stats <container-name>
```

### Container Logs

```bash
# View all logs
docker-compose logs

# View last 100 lines
docker-compose logs --tail=100

# Follow logs in real-time
docker-compose logs -f

# View logs for specific service
docker-compose logs -f backend
docker-compose logs -f database
```

## Health Monitoring

### Automated Health Checks

```bash
# Check all services health
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Health}}"

# Test backend endpoints
curl http://192.168.4.100:4000/health
curl http://192.168.4.100:4000/api/health
curl http://192.168.4.100:4000/api/v1/health/system
```

### Health Check Script

The `verify-server-health.sh` script provides automated health checking:

```bash
./scripts/verify-server-health.sh
```

## Deployment Checklist

**Before deploying any backend changes:**

- [ ] Code changes committed/pushed
- [ ] Database migrations created (if schema changed)
- [ ] Dependencies updated (if package.json changed)
- [ ] Environment variables verified
- [ ] SSH into server
- [ ] Pull latest code
- [ ] Install dependencies (if needed)
- [ ] Run database migrations (if needed)
- [ ] Rebuild container
- [ ] Restart service
- [ ] Wait for container to start (5-10 seconds)
- [ ] Verify container is running
- [ ] Check container logs for errors
- [ ] Test health endpoint
- [ ] Test API endpoint
- [ ] Monitor logs for 1-2 minutes

## Emergency Procedures

### Container Won't Start

```bash
# Check container logs
docker-compose logs backend

# Check container status
docker ps -a | grep backend

# Remove and recreate container
docker-compose rm -f backend
docker-compose up -d backend

# Check for port conflicts
netstat -tulpn | grep 4000
```

### Database Connection Issues

```bash
# Check database container
docker ps | grep database

# Test database connection
docker-compose exec database psql -U postgres -c "SELECT 1"

# Check database logs
docker-compose logs database

# Restart database (WARNING: may cause downtime)
docker-compose restart database
```

### Code Deployment Failed

```bash
# Rollback to previous version
git checkout <previous-commit>
docker-compose build backend
docker-compose up -d backend

# OR restore from backup
docker-compose down
# Restore database backup
docker-compose up -d
```

## Environment Variables

### Check Current Environment

```bash
# View environment variables in container
docker-compose exec backend env | grep -E "DATABASE|JWT|NODE_ENV"

# Check .env file
cat .env
```

### Update Environment Variables

```bash
# Edit .env file
nano .env

# Restart services to apply changes
docker-compose restart backend
```

## Quick Reference Commands

```bash
# Full deployment workflow
ssh andrew@192.168.4.100
cd /path/to/service-department/backend
git pull
npm install
npm run db:migrate:deploy
docker-compose build backend
docker-compose up -d backend
sleep 5
docker ps | grep backend
curl http://localhost:4000/health
docker-compose logs --tail=50 backend

# Quick health check
ssh andrew@192.168.4.100 "docker ps && curl -s http://localhost:4000/health"

# View recent errors
ssh andrew@192.168.4.100 "cd /path/to/service-department/backend && docker-compose logs --tail=100 backend | grep -i error"
```

## Notes

- **Always verify containers are healthy after updates**
- **Monitor logs for at least 1-2 minutes after deployment**
- **Test health endpoints before considering deployment complete**
- **Keep database backups before schema changes**
- **Document any manual database changes**

## Server Paths

**Update these paths based on actual server configuration:**

To find the actual paths on the server:
```bash
ssh andrew@192.168.4.100
find ~ -name "docker-compose.yml" -type f 2>/dev/null
find ~ -name "package.json" -path "*/backend/*" -type f 2>/dev/null
```

Common locations:
- Backend code: `~/service-department/backend` or `/home/andrew/service-department/backend`
- Docker compose: `~/service-department/docker-compose.yml` or `/home/andrew/service-department/docker-compose.yml`
- Environment file: `~/service-department/backend/.env` or `/home/andrew/service-department/backend/.env`

## Container Names

Based on `docker-compose.yml`:
- Backend container: `service-department-backend`
- Database container: `service-department-db`
- Network: `service-department-network`
