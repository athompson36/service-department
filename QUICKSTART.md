# Quick Start Guide - fs-dev Server

Get PROPER Management running on your Ubuntu server in minutes.

## Prerequisites Check

```bash
# SSH into your server
ssh andrew@192.168.4.100

# Check Docker
docker --version
docker-compose --version

# If not installed, see DEPLOYMENT.md for installation instructions
```

## First-Time Setup

### 1. Copy Project to Server

From your local machine:

```bash
# Option A: Use deploy script (recommended)
./deploy.sh

# Option B: Manual copy
rsync -avz --exclude 'node_modules' --exclude '.git' \
    ./ andrew@192.168.4.100:~/projects/the-service-department-app/
```

### 2. SSH into Server

```bash
ssh andrew@192.168.4.100
cd ~/projects/the-service-department-app
```

### 3. Create Environment File

```bash
cp .env.example .env
nano .env  # Set DB_PASSWORD to a strong password
```

### 4. Start Services

```bash
# Build and start
docker-compose up -d --build

# Check status
docker-compose ps
```

### 5. Initialize Database

```bash
# Run migrations
docker-compose exec backend npx prisma migrate dev --name init

# Generate Prisma client
docker-compose exec backend npx prisma generate
```

### 6. Verify It's Working

```bash
# Check backend health
curl http://localhost:4000

# Or from your local machine
curl http://192.168.4.100:4000
```

You should see:
```json
{
  "status": "ok",
  "message": "PROPER Management backend is running."
}
```

## Import Materials Data (Optional)

```bash
# Import regular materials
docker-compose exec backend ts-node scripts/import-materials.ts

# Import petroleum materials
docker-compose exec backend ts-node scripts/import-petroleum-materials.ts
```

## Common Operations

### View Logs

```bash
# All services
docker-compose logs -f

# Just backend
docker-compose logs -f backend
```

### Stop Services

```bash
docker-compose down
```

### Restart Services

```bash
docker-compose restart
```

### Access Database

```bash
# Prisma Studio (web GUI)
docker-compose exec backend npx prisma studio
# Then create SSH tunnel: ssh -L 5555:localhost:5555 andrew@192.168.4.100
# Access at http://localhost:5555

# Direct database access
docker-compose exec postgres psql -U service_department -d service_department
```

## Using Helper Script

The `docker-helper.sh` script makes common operations easier:

```bash
./docker-helper.sh start          # Start services
./docker-helper.sh stop           # Stop services
./docker-helper.sh logs backend   # View backend logs
./docker-helper.sh migrate init   # Run migration
./docker-helper.sh backup         # Backup database
./docker-helper.sh import-materials  # Import materials
```

## Access Points

- **Backend API**: http://192.168.4.100:4000
- **Database**: 192.168.4.100:5432 (internal Docker network)
- **Prisma Studio**: http://localhost:5555 (via SSH tunnel)

## Troubleshooting

### Services won't start

```bash
# Check logs
docker-compose logs

# Rebuild
docker-compose build --no-cache
docker-compose up -d
```

### Database connection errors

```bash
# Check if database is ready
docker-compose exec postgres pg_isready -U service_department

# Check database logs
docker-compose logs postgres
```

### Port already in use

Edit `docker-compose.yml` and change port mappings:
```yaml
ports:
  - "4001:4000"  # Change 4000 to 4001
```

## Next Steps

1. ✅ Verify backend is running
2. ✅ Import materials data
3. ✅ Test API endpoints
4. ✅ Set up backups
5. ✅ Configure monitoring

See `DEPLOYMENT.md` for detailed information.

