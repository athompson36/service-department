# Remote Server Context

## ⚠️ CRITICAL DEPLOYMENT REMINDER

**ALWAYS update and verify the backend server after making code/database changes!**

See `context-docs/BACKEND_SERVER_MANAGEMENT.md` for complete procedures.

## Server File Locations

**Base Directory**: `/home/andrew/Documents/fs-tech/service-department`

**Backend Directory**: `/home/andrew/Documents/fs-tech/service-department/backend`

**Docker Compose**: `/home/andrew/Documents/fs-tech/service-department/docker-compose.yml`

For complete file locations and Docker container information, see:
- `context-docs/BACKEND_SERVER_CONTEXT.md` - Complete server context with all paths

### Quick Deployment Checklist:
1. SSH: `ssh andrew@192.168.4.100`
2. Pull code: `git pull` (if using git)
3. Install deps: `npm install` (if package.json changed)
4. Migrate DB: `npm run db:migrate:deploy` (if schema changed)
5. Rebuild: `docker-compose build backend`
6. Restart: `docker-compose up -d backend`
7. Verify: `docker ps && curl http://localhost:4000/health`
8. Monitor: `docker-compose logs -f backend`

## Server Information
- **Host**: andrew@192.168.4.100
- **Purpose**: Remote server hosting the service-department application
- **Services**: 
  - Docker containers (backend, database)
  - PostgreSQL database (service-department-db)
  - Backend API (service-department-backend)

## Docker Containers
- `service-department-backend` - Backend API container
- `service-department-db` - PostgreSQL database container

## Common Commands

### Access Backend Container
```bash
ssh andrew@192.168.4.100 "docker exec -it service-department-backend <command>"
```

### Run Scripts in Backend Container
```bash
ssh andrew@192.168.4.100 "docker exec service-department-backend npx ts-node scripts/<script-name>.ts"
```

### Database Access
```bash
ssh andrew@192.168.4.100 "docker exec -it service-department-db psql -U service_department -d service_department"
```

### Check Container Status
```bash
ssh andrew@192.168.4.100 "docker ps | grep service-department"
```

### View Backend Logs
```bash
ssh andrew@192.168.4.100 "docker logs service-department-backend --tail 50"
```

## Environment
- Database is accessible from within Docker containers
- Backend container has all environment variables configured
- Use Docker exec to run scripts that need database access

## Admin API Key Generation

### Script Location
- `/app/scripts/generate-admin-key-direct.ts` - Direct database approach (recommended)
- `/app/scripts/create-rod-admin-key.ts` - Prisma-based approach

### Generate Admin API Key
```bash
ssh andrew@192.168.4.100 "docker exec service-department-backend npx ts-node scripts/generate-admin-key-direct.ts"
```

### Current Admin API Key
**Generated**: 2025-12-20 (06:55 UTC)
**Key**: `tsd_6e3dd1949e5ab3c1e2d06c31a8165aa2e58175ce07281542748438e1af9280af`
**User**: Rod (rod@servicedepartment.com)
**Role**: admin

**Previous Key** (invalid - was incorrectly stored): `tsd_f8fd07be199dc32cbf59902baf1ec42f5dce8b8cd2f50d78fe2a71f9048fd82e`

⚠️ **IMPORTANT**: Save API keys immediately - they cannot be retrieved again once generated!

