# Deployment Guide - fs-dev Server

This guide explains how to deploy PROPER Management to your Ubuntu server (fs-dev at 192.168.4.100).

## Prerequisites

### On fs-dev Server

1. **Docker installed**
   ```bash
   # Check if Docker is installed
   docker --version
   docker-compose --version
   
   # If not installed, install Docker:
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   
   # Install Docker Compose
   sudo apt-get update
   sudo apt-get install docker-compose-plugin
   ```

2. **Add user to docker group** (to run without sudo)
   ```bash
   sudo usermod -aG docker $USER
   # Log out and back in for changes to take effect
   ```

### On Your Local Machine

1. **SSH access** to fs-dev
   ```bash
   ssh andrew@192.168.4.100
   ```

2. **rsync** (usually pre-installed on macOS/Linux)

## Quick Deployment

### Option 1: Automated Deployment Script

```bash
# From project root
./deploy.sh
```

This script will:
1. Sync files to server
2. Build Docker images
3. Start services
4. Run database migrations
5. Generate Prisma client

### Option 2: Manual Deployment

#### Step 1: Copy files to server

```bash
# From your local machine
rsync -avz --progress \
    --exclude 'node_modules' \
    --exclude '.git' \
    --exclude 'dist' \
    ./ andrew@192.168.4.100:~/projects/the-service-department-app/
```

#### Step 2: SSH into server

```bash
ssh andrew@192.168.4.100
cd ~/projects/the-service-department-app
```

#### Step 3: Set up environment

```bash
# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    cp .env.example .env
    nano .env  # Edit and set DB_PASSWORD
fi
```

#### Step 4: Start services

```bash
# Build and start
docker-compose up -d --build

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

#### Step 5: Run migrations

```bash
# Run database migrations
docker-compose exec backend npx prisma migrate deploy

# Or if first time:
docker-compose exec backend npx prisma migrate dev --name init

# Generate Prisma client
docker-compose exec backend npx prisma generate
```

## Accessing Services

### Backend API
- **URL**: http://192.168.4.100:4000
- **Health Check**: http://192.168.4.100:4000/

### Database
- **Host**: 192.168.4.100
- **Port**: 5432
- **Database**: service_department
- **User**: service_department
- **Password**: (from .env file)

## Development Workflow

### Making Changes

1. **Edit code locally**
2. **Sync to server**:
   ```bash
   ./deploy.sh
   # Or manually:
   rsync -avz --exclude 'node_modules' --exclude '.git' ./ andrew@192.168.4.100:~/projects/the-service-department-app/
   ```
3. **Backend auto-reloads** (ts-node-dev watches for changes)

### Running Import Scripts

```bash
# SSH into server
ssh andrew@192.168.4.100
cd ~/projects/the-service-department-app

# Import materials
docker-compose exec backend ts-node scripts/import-materials.ts
docker-compose exec backend ts-node scripts/import-petroleum-materials.ts
```

### Viewing Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f postgres
```

### Database Access

```bash
# Prisma Studio (database GUI)
docker-compose exec backend npx prisma studio
# Access via SSH tunnel: ssh -L 5555:localhost:5555 andrew@192.168.4.100

# Direct database access
docker-compose exec postgres psql -U service_department -d service_department
```

## Troubleshooting

### Port Already in Use

If ports 4000 or 5432 are already in use:

1. Find what's using the port:
   ```bash
   sudo netstat -tulpn | grep :4000
   sudo netstat -tulpn | grep :5432
   ```

2. Either stop the conflicting service or change ports in `docker-compose.yml`

### Database Connection Issues

```bash
# Check if database is running
docker-compose ps postgres

# Check database logs
docker-compose logs postgres

# Test connection
docker-compose exec backend npx prisma db pull
```

### Backend Not Starting

```bash
# Check logs
docker-compose logs backend

# Rebuild
docker-compose build --no-cache backend
docker-compose up -d backend
```

### Reset Everything

```bash
# ⚠️ This deletes all data!
docker-compose down -v
docker-compose up -d --build
docker-compose exec backend npx prisma migrate dev --name init
```

## Backup and Restore

### Backup Database

```bash
# Create backup
docker-compose exec postgres pg_dump -U service_department service_department > backup_$(date +%Y%m%d_%H%M%S).sql

# Copy backup to local machine
scp andrew@192.168.4.100:~/projects/the-service-department-app/backup_*.sql ./
```

### Restore Database

```bash
# Copy backup to server
scp backup.sql andrew@192.168.4.100:~/projects/the-service-department-app/

# Restore
ssh andrew@192.168.4.100
cd ~/projects/the-service-department-app
docker-compose exec -T postgres psql -U service_department service_department < backup.sql
```

## Security Considerations

1. **Change default password** in `.env` file
2. **Don't commit `.env`** to git
3. **Use firewall** to restrict access if needed:
   ```bash
   sudo ufw allow 4000/tcp  # Backend API
   sudo ufw allow 5432/tcp # Database (only if needed externally)
   ```
4. **Use SSH keys** instead of passwords for SSH access
5. **Consider reverse proxy** (nginx) for production

## Production Recommendations

For production use:

1. **Use environment-specific configs** (production vs development)
2. **Set up automated backups**
3. **Use Docker secrets** for sensitive data
4. **Don't expose database port** externally
5. **Set up monitoring** (e.g., Prometheus, Grafana)
6. **Use HTTPS** with reverse proxy
7. **Set resource limits** in docker-compose.yml

## File Structure on Server

```
~/projects/the-service-department-app/
├── docker-compose.yml
├── .env
├── backend/
│   ├── src/
│   ├── prisma/
│   └── Dockerfile
└── ...
```

## Next Steps

After deployment:

1. ✅ Verify backend is running: http://192.168.4.100:4000
2. ✅ Run database migrations
3. ✅ Import materials data
4. ✅ Test API endpoints
5. ✅ Set up monitoring/logging
6. ✅ Configure backups

