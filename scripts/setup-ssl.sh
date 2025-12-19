#!/bin/bash

# SSL/TLS Setup Script
# Sets up Let's Encrypt SSL certificate for the API domain

set -e

DOMAIN="${1:-api.servicedepartment.com}"
EMAIL="${2:-admin@servicedepartment.com}"

echo "🔒 Setting up SSL/TLS for $DOMAIN"
echo ""

# Check if certbot is installed
if ! command -v certbot &> /dev/null; then
    echo "📦 Installing Certbot..."
    sudo apt-get update
    sudo apt-get install -y certbot python3-certbot-nginx
fi

# Check if nginx is installed
if ! command -v nginx &> /dev/null; then
    echo "⚠️  Nginx not found. Installing..."
    sudo apt-get install -y nginx
fi

# Stop nginx temporarily for standalone mode
echo "⏸️  Stopping nginx temporarily..."
sudo systemctl stop nginx || true

# Obtain certificate
echo "📜 Obtaining SSL certificate..."
sudo certbot certonly --standalone \
    --non-interactive \
    --agree-tos \
    --email "$EMAIL" \
    -d "$DOMAIN"

# Start nginx
echo "▶️  Starting nginx..."
sudo systemctl start nginx

# Setup auto-renewal
echo "🔄 Setting up auto-renewal..."
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Test renewal
echo "🧪 Testing certificate renewal..."
sudo certbot renew --dry-run

echo ""
echo "✅ SSL/TLS setup complete!"
echo ""
echo "📝 Next steps:"
echo "   1. Configure nginx with SSL (see nginx.conf.example)"
echo "   2. Update backend TRUST_PROXY=true"
echo "   3. Test HTTPS connection"
echo ""

