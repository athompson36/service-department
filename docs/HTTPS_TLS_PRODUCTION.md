# HTTPS/TLS Production Deployment Guide

This guide provides comprehensive instructions for deploying HTTPS/TLS in production for the Service Department Management System.

## Overview

The system requires HTTPS/TLS encryption for:
- Backend API (port 4000)
- Admin Dashboard (if web-hosted)
- Secure data transmission
- Compliance requirements

## Prerequisites

- Domain name configured with DNS
- Server with root/sudo access
- Ports 80 and 443 open in firewall
- Nginx installed (or alternative reverse proxy)

## SSL/TLS Certificate Options

### Option 1: Let's Encrypt (Recommended - Free)

**Pros:**
- Free
- Automated renewal
- Widely trusted
- Easy setup

**Cons:**
- 90-day validity (auto-renewal handles this)
- Requires domain validation

### Option 2: Commercial Certificate

**Pros:**
- Longer validity periods
- Extended validation options
- Support included

**Cons:**
- Cost
- Manual renewal

### Option 3: Self-Signed (Development Only)

**Pros:**
- No external dependencies
- Immediate setup

**Cons:**
- Browser warnings
- Not trusted by clients
- **NOT RECOMMENDED FOR PRODUCTION**

## Let's Encrypt Setup

### Step 1: Install Certbot

```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install certbot python3-certbot-nginx

# CentOS/RHEL
sudo yum install certbot python3-certbot-nginx

# macOS (Homebrew)
brew install certbot
```

### Step 2: Obtain Certificate

```bash
# Using the provided script
./scripts/setup-ssl.sh api.servicedepartment.com admin@servicedepartment.com

# Or manually
sudo certbot certonly --standalone \
    --non-interactive \
    --agree-tos \
    --email admin@servicedepartment.com \
    -d api.servicedepartment.com
```

### Step 3: Configure Nginx

1. **Copy example configuration:**
   ```bash
   sudo cp nginx.conf.example /etc/nginx/sites-available/service-department
   ```

2. **Update domain and paths:**
   ```bash
   sudo nano /etc/nginx/sites-available/service-department
   ```

3. **Enable site:**
   ```bash
   sudo ln -s /etc/nginx/sites-available/service-department /etc/nginx/sites-enabled/
   ```

4. **Test configuration:**
   ```bash
   sudo nginx -t
   ```

5. **Reload Nginx:**
   ```bash
   sudo systemctl reload nginx
   ```

### Step 4: Setup Auto-Renewal

```bash
# Enable certbot timer
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Test renewal
sudo certbot renew --dry-run

# Check timer status
sudo systemctl status certbot.timer
```

### Step 5: Configure Backend

Update backend environment variables:

```bash
# .env.production
TRUST_PROXY=true
HTTPS_ENABLED=true
NODE_ENV=production
```

## Nginx Configuration

### Complete Nginx Config

```nginx
# HTTP to HTTPS redirect
server {
    listen 80;
    server_name api.servicedepartment.com;
    
    # Redirect all HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

# HTTPS server
server {
    listen 443 ssl http2;
    server_name api.servicedepartment.com;

    # SSL Certificate paths (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/api.servicedepartment.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.servicedepartment.com/privkey.pem;
    
    # SSL Configuration - Modern and Secure
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305';
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_session_tickets off;
    
    # OCSP Stapling
    ssl_stapling on;
    ssl_stapling_verify on;
    ssl_trusted_certificate /etc/letsencrypt/live/api.servicedepartment.com/chain.pem;
    resolver 8.8.8.8 8.8.4.4 valid=300s;
    resolver_timeout 5s;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;

    # Logging
    access_log /var/log/nginx/service-department-access.log;
    error_log /var/log/nginx/service-department-error.log;

    # Client body size limit (for file uploads)
    client_max_body_size 50M;
    client_body_buffer_size 128k;

    # Timeouts
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;

    # Proxy to backend
    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # WebSocket support
        proxy_set_header Connection "upgrade";
    }

    # Health check endpoint (optional, no auth)
    location /health {
        proxy_pass http://localhost:4000/health;
        access_log off;
    }
}
```

## Docker Deployment with SSL

### Using Docker Compose

```yaml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
    depends_on:
      - backend
    restart: unless-stopped

  backend:
    build: ./backend
    environment:
      - TRUST_PROXY=true
      - HTTPS_ENABLED=true
      - NODE_ENV=production
    restart: unless-stopped
```

## SSL/TLS Best Practices

### 1. Use Strong Cipher Suites

Only allow modern, secure cipher suites:
- TLS 1.2 minimum
- TLS 1.3 preferred
- Disable weak ciphers (RC4, MD5, SHA1)

### 2. Enable HSTS

HTTP Strict Transport Security (HSTS) forces HTTPS:
```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

### 3. OCSP Stapling

Reduces SSL handshake time:
```nginx
ssl_stapling on;
ssl_stapling_verify on;
```

### 4. Perfect Forward Secrecy

Use ECDHE cipher suites for PFS.

### 5. Certificate Monitoring

Monitor certificate expiration:
```bash
# Check certificate expiry
sudo certbot certificates

# Setup monitoring alert
echo "0 0 1 * * certbot renew --quiet" | crontab -
```

## Testing SSL Configuration

### 1. SSL Labs Test

Visit: https://www.ssllabs.com/ssltest/
- Enter your domain
- Review grade (aim for A+)
- Fix any issues reported

### 2. Command Line Tests

```bash
# Test SSL connection
openssl s_client -connect api.servicedepartment.com:443 -servername api.servicedepartment.com

# Check certificate details
openssl x509 -in /etc/letsencrypt/live/api.servicedepartment.com/cert.pem -text -noout

# Test cipher suites
nmap --script ssl-enum-ciphers -p 443 api.servicedepartment.com
```

### 3. Browser Testing

- Test in Chrome, Firefox, Safari, Edge
- Verify no mixed content warnings
- Check security indicators (lock icon)

## Troubleshooting

### Certificate Not Renewing

```bash
# Check certbot logs
sudo journalctl -u certbot

# Manual renewal
sudo certbot renew

# Check timer
sudo systemctl status certbot.timer
```

### Nginx SSL Errors

```bash
# Check Nginx error log
sudo tail -f /var/log/nginx/error.log

# Test configuration
sudo nginx -t

# Check certificate paths
sudo ls -la /etc/letsencrypt/live/api.servicedepartment.com/
```

### Mixed Content Warnings

Ensure all resources use HTTPS:
- API calls use `https://`
- Images, scripts, stylesheets use HTTPS
- External resources use HTTPS

### Backend Not Trusting Proxy

Set `TRUST_PROXY=true` in backend environment:
```bash
# .env.production
TRUST_PROXY=true
```

## Production Checklist

- [ ] Domain DNS configured correctly
- [ ] Ports 80 and 443 open in firewall
- [ ] Certbot installed and configured
- [ ] SSL certificate obtained
- [ ] Nginx configured with SSL
- [ ] Auto-renewal enabled and tested
- [ ] Backend TRUST_PROXY enabled
- [ ] Security headers configured
- [ ] SSL Labs test passed (A or A+)
- [ ] All browsers tested
- [ ] Monitoring alerts configured
- [ ] Documentation updated

## Maintenance

### Monthly Tasks

- [ ] Check certificate expiry
- [ ] Review SSL Labs grade
- [ ] Check renewal logs
- [ ] Update Nginx if needed

### Quarterly Tasks

- [ ] Review security headers
- [ ] Update cipher suites if needed
- [ ] Review access logs for issues
- [ ] Test disaster recovery

## Resources

- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [SSL Labs SSL Test](https://www.ssllabs.com/ssltest/)
- [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/)
- [Nginx SSL Configuration](https://nginx.org/en/docs/http/configuring_https_servers.html)

