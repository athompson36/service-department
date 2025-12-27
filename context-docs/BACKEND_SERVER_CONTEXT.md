# Backend Server Context

## Server Information

- **Host**: `andrew@192.168.4.100`
- **SSH Command**: `ssh andrew@192.168.4.100`
- **Base Directory**: `/home/andrew/Documents/fs-tech/service-department`

---

## Server File Locations

### Project Root
```
/home/andrew/Documents/fs-tech/service-department/
```

### Backend Directory
```
/home/andrew/Documents/fs-tech/service-department/backend/
```

### Key Backend Files
```
/home/andrew/Documents/fs-tech/service-department/backend/
├── src/
│   ├── index.ts                    # Main entry point
│   ├── routes/                     # API routes
│   │   ├── time-cards.ts          # Time card CRUD routes
│   │   ├── schedules.ts           # Schedule CRUD routes
│   │   ├── legal.ts               # Legal document CRUD routes
│   │   ├── compliance.ts          # Compliance routes
│   │   ├── bank-accounts.ts       # Bank account routes
│   │   └── ...                    # Other routes
│   ├── services/                   # Business logic
│   ├── middleware/                 # Express middleware
│   └── lib/
│       └── prisma.ts              # Prisma client
├── prisma/
│   ├── schema.prisma              # Database schema
│   └── migrations/                # Database migrations
├── package.json                   # Dependencies
├── .env                           # Environment variables
├── Dockerfile                     # Docker build file
└── tsconfig.json                  # TypeScript config
```

### Docker Compose File
```
/home/andrew/Documents/fs-tech/service-department/docker-compose.yml
```

### Environment File
```
/home/andrew/Documents/fs-tech/service-department/backend/.env
```

---

## Docker Container Information

### Container Names

1. **Backend Container**
   - **Name**: `service-department-backend`
   - **Service**: `backend`
   - **Port**: `4000:4000` (host:container)
   - **Image**: Built from `./backend/Dockerfile`

2. **Database Container**
   - **Name**: `service-department-db`
   - **Service**: `postgres`
   - **Port**: `5433:5432` (host:container)
   - **Image**: `postgres:16-alpine`

### Docker Network

- **Network Name**: `service-department-network`
- **Type**: `bridge`

### Docker Volumes

1. **PostgreSQL Data**
   - **Volume**: `postgres_data`
   - **Mount Point**: `/var/lib/postgresql/data` (inside container)

2. **Backend Code** (Development)
   - **Host Path**: `./backend`
   - **Container Path**: `/app`
   - **Note**: Code is mounted, so changes reflect immediately

---

## Container File Locations

### Inside Backend Container (`service-department-backend`)

```
/app/                              # Working directory (mapped from ./backend)
├── src/                           # Source code
│   ├── index.ts
│   ├── routes/
│   ├── services/
│   └── ...
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── package.json
├── node_modules/                  # Installed dependencies
└── dist/                          # Compiled JavaScript (if built)
```

### Inside Database Container (`service-department-db`)

```
/var/lib/postgresql/data/          # PostgreSQL data directory
/docker-entrypoint-initdb.d/       # Initialization scripts
  └── init.sql                     # Initial database setup
```

---

## Common Commands

### SSH Access

```bash
# Connect to server
ssh andrew@192.168.4.100

# Navigate to project
cd /home/andrew/Documents/fs-tech/service-department

# Navigate to backend
cd /home/andrew/Documents/fs-tech/service-department/backend
```

### Docker Container Management

```bash
# Check container status
docker ps | grep service-department

# View all containers (including stopped)
docker ps -a | grep service-department

# Check container health
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Health}}"
```

### Access Backend Container

```bash
# Execute command in backend container
docker exec -it service-department-backend <command>

# Open interactive shell in backend container
docker exec -it service-department-backend /bin/sh

# Run Prisma commands in container
docker exec -it service-department-backend npx prisma <command>

# Run npm scripts in container
docker exec -it service-department-backend npm run <script>
```

### Access Database Container

```bash
# Connect to PostgreSQL in database container
docker exec -it service-department-db psql -U service_department -d service_department

# Run SQL commands
docker exec -it service-department-db psql -U service_department -d service_department -c "SELECT version();"
```

### Docker Compose Commands

```bash
# Navigate to project root (where docker-compose.yml is)
cd /home/andrew/Documents/fs-tech/service-department

# View container status
docker-compose ps

# View logs
docker-compose logs backend
docker-compose logs postgres

# Follow logs (real-time)
docker-compose logs -f backend

# Restart backend
docker-compose restart backend

# Restart database
docker-compose restart postgres

# Restart all services
docker-compose restart

# Stop services
docker-compose stop

# Start services
docker-compose start

# Rebuild and restart backend
docker-compose build backend
docker-compose up -d backend

# Execute command in backend container
docker-compose exec backend <command>

# Execute command in database container
docker-compose exec postgres <command>
```

---

## Database Operations

### Run Prisma Migrations

```bash
# From server (outside container)
cd /home/andrew/Documents/fs-tech/service-department/backend
docker-compose exec backend npx prisma migrate dev

# Or from inside container
docker exec -it service-department-backend npx prisma migrate dev

# For production
docker-compose exec backend npx prisma migrate deploy
```

### Generate Prisma Client

```bash
# From server
cd /home/andrew/Documents/fs-tech/service-department/backend
docker-compose exec backend npx prisma generate

# Or from inside container
docker exec -it service-department-backend npx prisma generate
```

### Access Database Directly

```bash
# Connect via psql
docker exec -it service-department-db psql -U service_department -d service_department

# Run SQL file
docker exec -i service-department-db psql -U service_department -d service_department < /path/to/file.sql

# Export database
docker exec service-department-db pg_dump -U service_department service_department > backup.sql

# Import database
docker exec -i service-department-db psql -U service_department -d service_department < backup.sql
```

---

## Deployment Workflow

### Standard Deployment Steps

```bash
# 1. SSH into server
ssh andrew@192.168.4.100

# 2. Navigate to project
cd /home/andrew/Documents/fs-tech/service-department

# 3. Pull latest code (if using git)
git pull origin main

# 4. Navigate to backend
cd backend

# 5. Install dependencies (if package.json changed)
docker-compose exec backend npm install

# 6. Run database migrations (if schema changed)
docker-compose exec backend npx prisma migrate deploy
docker-compose exec backend npx prisma generate

# 7. Rebuild backend container (if code changed)
docker-compose build backend

# 8. Restart backend
docker-compose restart backend

# 9. Wait for startup
sleep 10

# 10. Verify health
curl http://localhost:4000/health
curl http://localhost:4000/api/health

# 11. Check logs
docker-compose logs --tail=50 backend
```

### Quick Health Check

```bash
# One-liner from local machine
ssh andrew@192.168.4.100 "cd /home/andrew/Documents/fs-tech/service-department && docker ps && curl -s http://localhost:4000/health"
```

---

## Environment Variables

### Backend Container Environment

- **File**: `/home/andrew/Documents/fs-tech/service-department/backend/.env`
- **Loaded via**: `env_file: - backend/.env` in docker-compose.yml
- **Key Variables**:
  - `DATABASE_URL` - PostgreSQL connection string
  - `PORT` - Backend port (4000)
  - `NODE_ENV` - Environment (development/production)
  - OpenAI API keys for AI agents

### Database Connection

- **From Host**: `postgresql://service_department:password@192.168.4.100:5433/service_department`
- **From Container**: `postgresql://service_department:password@postgres:5432/service_department`
- **Note**: Containers use service name `postgres` for internal connection

---

## Log Locations

### Backend Logs

```bash
# View logs
docker logs service-department-backend

# Follow logs
docker logs -f service-department-backend

# Last 100 lines
docker logs --tail=100 service-department-backend

# Search for errors
docker logs service-department-backend 2>&1 | grep -i error
```

### Database Logs

```bash
# View logs
docker logs service-department-db

# Follow logs
docker logs -f service-department-db
```

### Docker Compose Logs

```bash
# All services
docker-compose logs

# Specific service
docker-compose logs backend
docker-compose logs postgres

# Follow logs
docker-compose logs -f backend
```

---

## Ports and Networking

### Exposed Ports

- **Backend API**: `4000` (host) → `4000` (container)
- **PostgreSQL**: `5433` (host) → `5432` (container)

### Network Access

- **From Host**: `http://localhost:4000` or `http://192.168.4.100:4000`
- **From Network**: `http://192.168.4.100:4000`
- **Database (External)**: `192.168.4.100:5433`
- **Database (Internal)**: `postgres:5432` (from within Docker network)

---

## File Path Reference

### Quick Path Reference

| Purpose | Server Path | Container Path |
|---------|-------------|----------------|
| Project Root | `/home/andrew/Documents/fs-tech/service-department` | N/A |
| Backend Code | `/home/andrew/Documents/fs-tech/service-department/backend` | `/app` |
| Docker Compose | `/home/andrew/Documents/fs-tech/service-department/docker-compose.yml` | N/A |
| Environment File | `/home/andrew/Documents/fs-tech/service-department/backend/.env` | `/app/.env` |
| Prisma Schema | `/home/andrew/Documents/fs-tech/service-department/backend/prisma/schema.prisma` | `/app/prisma/schema.prisma` |
| Database Data | Docker volume `postgres_data` | `/var/lib/postgresql/data` |
| Node Modules | `/home/andrew/Documents/fs-tech/service-department/backend/node_modules` | `/app/node_modules` |

---

## Troubleshooting

### Container Not Starting

```bash
# Check container status
docker ps -a | grep service-department-backend

# Check logs for errors
docker logs service-department-backend

# Check if port is in use
netstat -tulpn | grep 4000

# Restart container
docker-compose restart backend
```

### Database Connection Issues

```bash
# Check database container
docker ps | grep service-department-db

# Test database connection from backend container
docker exec -it service-department-backend npx prisma db pull

# Check database logs
docker logs service-department-db
```

### Code Changes Not Reflecting

```bash
# Verify volume mount
docker inspect service-department-backend | grep -A 10 Mounts

# Restart container to pick up changes
docker-compose restart backend

# Check if file is actually changed
docker exec service-department-backend ls -la /app/src/routes/
```

---

## Quick Reference Commands

```bash
# Full deployment
ssh andrew@192.168.4.100 "cd /home/andrew/Documents/fs-tech/service-department/backend && docker-compose exec backend npx prisma migrate deploy && docker-compose exec backend npx prisma generate && docker-compose build backend && docker-compose restart backend && sleep 10 && curl -s http://localhost:4000/health"

# Quick restart
ssh andrew@192.168.4.100 "cd /home/andrew/Documents/fs-tech/service-department && docker-compose restart backend"

# View logs
ssh andrew@192.168.4.100 "cd /home/andrew/Documents/fs-tech/service-department && docker-compose logs --tail=50 backend"

# Health check
ssh andrew@192.168.4.100 "curl -s http://localhost:4000/health"
```

---

**Last Updated**: January 2025  
**Server**: andrew@192.168.4.100  
**Base Path**: `/home/andrew/Documents/fs-tech/service-department`

