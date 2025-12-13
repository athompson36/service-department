#!/bin/bash

# Docker Setup Script for The Service Department on fs-dev Server
# Run this script on the Ubuntu server (andrew@192.168.4.100)

set -e

echo "🐳 Setting up Docker on fs-dev server..."
echo ""

# Check if running as root
if [ "$EUID" -eq 0 ]; then 
   echo "⚠️  Please run this script as a regular user (not root)"
   echo "   Docker will prompt for sudo when needed"
   exit 1
fi

# Check if Docker is already installed
if command -v docker &> /dev/null; then
    echo "✅ Docker is already installed"
    docker --version
    docker-compose --version
    echo ""
    
    # Check if user is in docker group
    if groups | grep -q docker; then
        echo "✅ User is in docker group"
    else
        echo "⚠️  Adding user to docker group..."
        sudo usermod -aG docker $USER
        echo "✅ User added to docker group"
        echo "⚠️  You need to log out and back in for this to take effect"
        echo "   Or run: newgrp docker"
    fi
else
    echo "📦 Installing Docker..."
    
    # Remove old versions
    sudo apt-get remove -y docker docker-engine docker.io containerd runc 2>/dev/null || true
    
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
    
    # Install Docker Engine
    sudo apt-get update
    sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    
    # Add user to docker group
    sudo usermod -aG docker $USER
    
    echo "✅ Docker installed successfully!"
    echo "⚠️  You need to log out and back in for docker group changes to take effect"
    echo "   Or run: newgrp docker"
    echo ""
fi

# Verify Docker installation
echo "🔍 Verifying Docker installation..."
if docker --version &> /dev/null; then
    echo "✅ Docker is working"
    docker --version
else
    echo "❌ Docker is not working. You may need to:"
    echo "   1. Log out and back in"
    echo "   2. Run: newgrp docker"
    echo "   3. Or restart the system"
    exit 1
fi

# Check Docker Compose
if docker compose version &> /dev/null; then
    echo "✅ Docker Compose is working"
    docker compose version
else
    echo "❌ Docker Compose is not working"
    exit 1
fi

echo ""
echo "🎉 Docker setup complete!"
echo ""
echo "Next steps:"
echo "  1. If you were added to docker group, log out and back in (or run: newgrp docker)"
echo "  2. Test Docker: docker run hello-world"
echo "  3. Set up the project: cd ~/projects/the-service-department-app"
echo "  4. Start services: docker-compose up -d"

