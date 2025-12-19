# Remote Docker Container Update Guide

## Quick Update Commands

After SSHing into the remote server (`ssh andrew@192.168.4.100`), run these commands:

### Option 1: Using Docker Compose (Recommended)

```bash
# Navigate to project directory (adjust path as needed)
cd ~/service-departmen  # or wherever your project is located

# Stop existing containers
docker-compose down

# Pull latest base images
docker pull postgres:16-alpine
docker pull node:20-alpine
docker pull nginx:alpine

# Rebuild containers
docker-compose build --no-cache --pull

# Start updated containers
docker-compose up -d

# Check status
docker-compose ps
docker-compose logs -f
```

### Option 2: Update Individual Containers

```bash
# List all containers
docker ps -a

# For each container, pull the latest image and restart
# Example:
docker stop <container-name>
docker pull <image-name>
docker start <container-name>

# Or update all running containers at once:
for container in $(docker ps --format "{{.Names}}"); do
    echo "Updating $container..."
    IMAGE=$(docker inspect --format='{{.Config.Image}}' "$container")
    docker stop "$container"
    docker pull "$IMAGE"
    docker start "$container"
done
```

### Option 3: Using the Update Script

1. Copy the script to the server:
   ```bash
   scp scripts/update-docker-remote.sh andrew@192.168.4.100:~/update-docker-containers.sh
   ```

2. SSH into the server:
   ```bash
   ssh andrew@192.168.4.100
   ```

3. Run the script:
   ```bash
   chmod +x ~/update-docker-containers.sh
   ~/update-docker-containers.sh
   ```

## Manual Step-by-Step Process

### 1. Check Current Status

```bash
# Check running containers
docker ps

# Check all containers (including stopped)
docker ps -a

# Check Docker images
docker images

# Check docker-compose status
docker-compose ps
```

### 2. Update Base Images

```bash
# Update PostgreSQL
docker pull postgres:16-alpine

# Update Node.js
docker pull node:20-alpine

# Update Nginx (if used)
docker pull nginx:alpine
```

### 3. Rebuild and Restart

```bash
# Navigate to project directory
cd ~/service-departmen  # Adjust path as needed

# Stop containers
docker-compose down

# Rebuild with latest images
docker-compose build --no-cache --pull

# Start containers
docker-compose up -d

# Verify they're running
docker-compose ps
```

### 4. Check Logs

```bash
# View all logs
docker-compose logs

# Follow logs in real-time
docker-compose logs -f

# View logs for specific service
docker-compose logs -f backend
docker-compose logs -f postgres
```

## Troubleshooting

### If containers fail to start:

```bash
# Check logs for errors
docker-compose logs

# Check container status
docker ps -a

# Restart a specific container
docker-compose restart <service-name>

# Rebuild a specific service
docker-compose build --no-cache <service-name>
docker-compose up -d <service-name>
```

### If you need to clean up:

```bash
# Remove stopped containers
docker container prune

# Remove unused images
docker image prune -a

# Remove unused volumes (be careful!)
docker volume prune
```

### Check Docker system resources:

```bash
# Check disk usage
docker system df

# Check container resource usage
docker stats
```

## Production Update (Blue-Green Deployment)

If using blue-green deployment:

```bash
# Update blue environment
docker-compose -f docker-compose.blue.yml pull
docker-compose -f docker-compose.blue.yml up -d

# Test blue environment
# ... perform testing ...

# Switch to blue (update nginx/load balancer)
# ... update configuration ...

# Update green environment for next deployment
docker-compose -f docker-compose.green.yml pull
docker-compose -f docker-compose.green.yml up -d
```

## Notes

- Always backup your database before updating containers
- Test updates in a staging environment first if possible
- Monitor logs after updates to ensure everything is working
- Keep your docker-compose files in version control
- Consider using Docker tags for version pinning in production

