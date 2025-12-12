# Docker Setup for PROPER Management

This directory contains Docker configuration for running the application on fs-dev (Ubuntu server).

## Prerequisites

- Docker installed on fs-dev server
- Docker Compose installed
- SSH access to fs-dev (andrew@192.168.4.100)

## Quick Start

### 1. Copy files to server

```bash
# From your local machine, copy the project to fs-dev
scp -r /Users/andrew/Documents/fs-tech/the-service-department-app andrew@192.168.4.100:~/projects/
```

### 2. SSH into server

```bash
ssh andrew@192.168.4.100
cd ~/projects/the-service-department-app
```

### 3. Set up environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env and set DB_PASSWORD (use a strong password)
nano .env
```

### 4. Start services

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Check status
docker-compose ps
```

### 5. Run database migrations

```bash
# Run migrations
docker-compose exec backend npx prisma migrate dev --name init

# Or if you need to generate Prisma client
docker-compose exec backend npx prisma generate
```

### 6. Import materials (optional)

```bash
# Import regular materials
docker-compose exec backend ts-node scripts/import-materials.ts --dry-run
docker-compose exec backend ts-node scripts/import-materials.ts

# Import petroleum materials
docker-compose exec backend ts-node scripts/import-petroleum-materials.ts --dry-run
docker-compose exec backend ts-node scripts/import-petroleum-materials.ts
```

## Services

### PostgreSQL Database
- **Port**: 5432 (exposed to host)
- **Database**: service_department
- **User**: service_department
- **Password**: Set in `.env` file
- **Data Volume**: `postgres_data` (persists data)

### Backend API
- **Port**: 4000 (exposed to host)
- **URL**: http://192.168.4.100:4000
- **Hot Reload**: Enabled (volume mount for code changes)
- **Logs**: Available via `docker-compose logs backend`

## Common Commands

### View logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f postgres
```

### Stop services
```bash
docker-compose down
```

### Stop and remove volumes (⚠️ deletes database)
```bash
docker-compose down -v
```

### Restart a service
```bash
docker-compose restart backend
docker-compose restart postgres
```

### Execute commands in container
```bash
# Run Prisma commands
docker-compose exec backend npx prisma studio

# Run import scripts
docker-compose exec backend ts-node scripts/import-materials.ts

# Access database directly
docker-compose exec postgres psql -U service_department -d service_department
```

### Rebuild after code changes
```bash
# Rebuild backend
docker-compose build backend

# Rebuild and restart
docker-compose up -d --build backend
```

## Development Workflow

### Making Code Changes

The backend code is mounted as a volume, so changes are reflected immediately:

1. Edit code on your local machine
2. Sync to server (or use git)
3. Backend will auto-reload (ts-node-dev watches for changes)

### Database Migrations

```bash
# Create a new migration
docker-compose exec backend npx prisma migrate dev --name migration_name

# Apply migrations in production
docker-compose exec backend npx prisma migrate deploy
```

### Accessing Prisma Studio

```bash
# Start Prisma Studio (database GUI)
docker-compose exec backend npx prisma studio

# Access at http://192.168.4.100:5555
# (You may need to port forward or access via SSH tunnel)
```

## Network Access

### From Local Machine

- **Backend API**: http://192.168.4.100:4000
- **Database**: 192.168.4.100:5432

### SSH Tunnel for Prisma Studio

```bash
# Create SSH tunnel for Prisma Studio
ssh -L 5555:localhost:5555 andrew@192.168.4.100

# Then in another terminal on server:
docker-compose exec backend npx prisma studio
# Access at http://localhost:5555
```

## Backup and Restore

### Backup Database

```bash
# Create backup
docker-compose exec postgres pg_dump -U service_department service_department > backup_$(date +%Y%m%d_%H%M%S).sql

# Or using docker exec directly
docker exec service-department-db pg_dump -U service_department service_department > backup.sql
```

### Restore Database

```bash
# Restore from backup
docker-compose exec -T postgres psql -U service_department service_department < backup.sql
```

## Troubleshooting

### Database connection issues

```bash
# Check if database is running
docker-compose ps postgres

# Check database logs
docker-compose logs postgres

# Test connection
docker-compose exec backend npx prisma db pull
```

### Backend not starting

```bash
# Check backend logs
docker-compose logs backend

# Rebuild backend
docker-compose build --no-cache backend
docker-compose up -d backend
```

### Port conflicts

If ports 4000 or 5432 are already in use:

1. Edit `docker-compose.yml`
2. Change port mappings (e.g., `"4001:4000"` for backend)
3. Restart services

### Reset everything

```bash
# Stop and remove everything (⚠️ deletes database)
docker-compose down -v

# Rebuild and start fresh
docker-compose up -d --build
```

## Production Considerations

For production deployment:

1. Use strong passwords in `.env`
2. Don't expose database port (remove `5432:5432` mapping)
3. Use environment-specific configs
4. Set up proper backups
5. Use Docker secrets for sensitive data
6. Consider using Docker Swarm or Kubernetes for orchestration

## File Structure

```
.
├── docker-compose.yml          # Main Docker Compose configuration
├── .env                        # Environment variables (create from .env.example)
├── backend/
│   ├── Dockerfile             # Backend container definition
│   └── .dockerignore          # Files to exclude from Docker build
└── docker/
    └── README.md              # This file
```

