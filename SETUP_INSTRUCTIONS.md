# Setup Instructions for fs-dev Server

Since I cannot directly SSH into your server, here are the steps to set up Docker and deploy the application.

## Step 1: Copy Setup Script to Server

From your local machine:

```bash
# Copy the setup script
scp setup-docker.sh andrew@192.168.4.100:~/

# Or if you prefer, copy the entire project
rsync -avz --exclude 'node_modules' --exclude '.git' \
    ./ andrew@192.168.4.100:~/projects/the-service-department-app/
```

## Step 2: SSH into Server

```bash
ssh andrew@192.168.4.100
```

## Step 3: Run Docker Setup Script

```bash
# Make script executable (if not already)
chmod +x ~/setup-docker.sh

# Run the setup script
~/setup-docker.sh
```

The script will:
- Check if Docker is installed
- Install Docker if needed
- Add your user to the docker group
- Verify the installation

**Important**: After the script completes, you may need to:
```bash
# Option 1: Log out and back in
exit
ssh andrew@192.168.4.100

# Option 2: Activate docker group without logging out
newgrp docker
```

## Step 4: Verify Docker Installation

```bash
# Test Docker
docker run hello-world

# Check Docker Compose
docker compose version
```

## Step 5: Set Up Project Directory

```bash
# Create projects directory if it doesn't exist
mkdir -p ~/projects

# If you haven't copied the project yet, do it now from your local machine:
# rsync -avz --exclude 'node_modules' --exclude '.git' \
#     ./ andrew@192.168.4.100:~/projects/the-service-department-app/

cd ~/projects/the-service-department-app
```

## Step 6: Configure Environment

```bash
# Create .env file
cp .env.example .env

# Edit .env and set a strong password
nano .env
# Set: DB_PASSWORD=your_strong_password_here
```

## Step 7: Start Services

```bash
# Build and start Docker services
docker-compose up -d --build

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

## Step 8: Initialize Database

```bash
# Run database migrations
docker-compose exec backend npx prisma migrate dev --name init

# Generate Prisma client
docker-compose exec backend npx prisma generate
```

## Step 9: Verify It's Working

```bash
# Test the API
curl http://localhost:4000

# Or from your local machine
curl http://192.168.4.100:4000
```

You should see:
```json
{
  "status": "ok",
  "message": "The Service Department backend is running."
}
```

## Step 10: Import Materials (Optional)

```bash
# Import regular materials
docker-compose exec backend ts-node scripts/import-materials.ts

# Import petroleum materials
docker-compose exec backend ts-node scripts/import-petroleum-materials.ts
```

## Troubleshooting

### Cannot connect to server

If you get "No route to host" or connection refused:

1. **Check server is running**: Ping the server
   ```bash
   ping 192.168.4.100
   ```

2. **Check SSH is running**: 
   ```bash
   # On the server
   sudo systemctl status ssh
   ```

3. **Check firewall**:
   ```bash
   # On the server
   sudo ufw status
   ```

4. **Verify IP address**: The server IP might have changed

### Docker permission denied

If you get "permission denied" errors:

```bash
# Add user to docker group (if not already)
sudo usermod -aG docker $USER

# Log out and back in, or:
newgrp docker
```

### Port already in use

If ports 4000 or 5432 are already in use:

1. Find what's using them:
   ```bash
   sudo netstat -tulpn | grep :4000
   sudo netstat -tulpn | grep :5432
   ```

2. Either stop the conflicting service or change ports in `docker-compose.yml`

## Alternative: Manual Docker Installation

If the script doesn't work, you can install Docker manually:

```bash
# Update package index
sudo apt-get update

# Install prerequisites
sudo apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

# Add Docker's official GPG key
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# Set up repository
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# Install Docker
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Add user to docker group
sudo usermod -aG docker $USER

# Log out and back in, or:
newgrp docker

# Verify installation
docker run hello-world
```

## Quick Reference

Once everything is set up, use the helper script:

```bash
cd ~/projects/the-service-department-app
./docker-helper.sh start      # Start services
./docker-helper.sh logs        # View logs
./docker-helper.sh status      # Check status
./docker-helper.sh backup      # Backup database
```

## Need Help?

If you encounter issues:

1. Check logs: `docker-compose logs`
2. Check service status: `docker-compose ps`
3. Verify Docker: `docker ps`
4. Check network: `docker network ls`

See `DEPLOYMENT.md` for more detailed information.











