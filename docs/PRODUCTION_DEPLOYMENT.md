# Production Deployment Guide

This guide covers production deployment, CI/CD setup, SSL/TLS configuration, and monitoring.

## Table of Contents

- [CI/CD Pipeline](#cicd-pipeline)
- [SSL/TLS Configuration](#ssltls-configuration)
- [Reverse Proxy Setup](#reverse-proxy-setup)
- [Monitoring Setup](#monitoring-setup)
- [Backup Automation](#backup-automation)
- [Deployment Checklist](#deployment-checklist)

## CI/CD Pipeline

### GitHub Actions Workflows

The project includes automated CI/CD workflows:

1. **Test Workflow** (`.github/workflows/test.yml`)
   - Runs on every push and PR
   - Tests backend with PostgreSQL
   - Generates coverage reports

2. **Deploy Workflow** (`.github/workflows/deploy.yml`)
   - Deploys on push to `main` branch
   - Builds and tests before deployment
   - Supports Docker and direct deployment

3. **Security Scan** (`.github/workflows/security-scan.yml`)
   - Weekly security audits
   - Dependency vulnerability scanning
   - Secret detection

### Setup CI/CD

1. **Configure GitHub Secrets**
   ```
   DEPLOY_HOST=your-server-ip
   DEPLOY_USER=deploy-user
   DEPLOY_SSH_KEY=your-ssh-private-key
   DOCKER_REGISTRY=your-registry-url (optional)
   DOCKER_USERNAME=your-username (optional)
   DOCKER_PASSWORD=your-password (optional)
   ```

2. **Enable Workflows**
   - Workflows are automatically enabled
   - Push to `main` triggers deployment
   - Check Actions tab for status

### Manual Deployment

```bash
# Using deploy script
./deploy.sh

# Or manually
docker-compose down
docker-compose build
docker-compose up -d
docker-compose exec backend npx prisma migrate deploy
```

## SSL/TLS Configuration

### Using Let's Encrypt (Recommended)

1. **Install Certbot**
   ```bash
   sudo apt-get update
   sudo apt-get install certbot python3-certbot-nginx
   ```

2. **Obtain Certificate**
   ```bash
   sudo certbot --nginx -d api.servicedepartment.com
   ```

3. **Auto-renewal**
   ```bash
   sudo certbot renew --dry-run
   ```

### Using Nginx Reverse Proxy

**nginx.conf**:
```nginx
server {
    listen 80;
    server_name api.servicedepartment.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.servicedepartment.com;

    ssl_certificate /etc/letsencrypt/live/api.servicedepartment.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.servicedepartment.com/privkey.pem;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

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
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

### Using Docker with SSL

**docker-compose.prod.yml**:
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
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - backend
    networks:
      - service-department-network

  backend:
    # ... existing backend config
    environment:
      NODE_ENV: production
      TRUST_PROXY: true  # Important for reverse proxy
```

## Reverse Proxy Setup

### Nginx Configuration

1. **Install Nginx**
   ```bash
   sudo apt-get install nginx
   ```

2. **Configure Backend Proxy**
   - See SSL/TLS section above for full config
   - Update `proxy_pass` to your backend URL

3. **Enable and Start**
   ```bash
   sudo systemctl enable nginx
   sudo systemctl start nginx
   ```

### Apache Configuration

**apache.conf**:
```apache
<VirtualHost *:443>
    ServerName api.servicedepartment.com
    
    SSLEngine on
    SSLCertificateFile /etc/letsencrypt/live/api.servicedepartment.com/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/api.servicedepartment.com/privkey.pem
    
    ProxyPreserveHost On
    ProxyPass / http://localhost:4000/
    ProxyPassReverse / http://localhost:4000/
    
    # Security Headers
    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
    Header always set X-Frame-Options "DENY"
    Header always set X-Content-Type-Options "nosniff"
</VirtualHost>
```

## Monitoring Setup

### Application Monitoring

1. **Health Endpoints**
   ```bash
   GET /api/health
   GET /api/health/metrics
   GET /api/health/database
   ```

2. **Sentry Error Tracking**
   - Already integrated
   - Configure `SENTRY_DSN` in environment
   - Errors automatically tracked

3. **Log Aggregation**
   - Logs written to `logs/` directory
   - JSON format for easy parsing
   - Daily rotation enabled

### System Monitoring

**Prometheus + Grafana** (Optional):

```yaml
# docker-compose.monitoring.yml
services:
  prometheus:
    image: prom/prometheus
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"

  grafana:
    image: grafana/grafana
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
```

### Uptime Monitoring

Use external services:
- **UptimeRobot** - Free tier available
- **Pingdom** - Advanced monitoring
- **StatusCake** - Simple uptime checks

Configure to check:
- `https://api.servicedepartment.com/api/health`
- Expected response: `{"status":"ok"}`

## Backup Automation

### Database Backups

1. **Automated Backup Script**
   ```bash
   # Run daily at 2 AM
   0 2 * * * /path/to/scripts/database-backup-automated.sh
   ```

2. **Backup to Cloud**
   ```bash
   # Add to backup script
   aws s3 cp backups/ s3://your-bucket/backups/ --recursive
   ```

3. **Backup Retention**
   - Configured in `database-backup.sh`
   - Default: 30 days
   - Adjust `BACKUP_RETENTION_DAYS` as needed

### File Backups

```bash
# Backup uploads directory
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz backend/uploads/
```

## Deployment Checklist

### Pre-Deployment

- [ ] All tests passing
- [ ] Security audit completed
- [ ] Environment variables configured
- [ ] Database migrations tested
- [ ] Backup current production data
- [ ] SSL certificates obtained
- [ ] Domain DNS configured
- [ ] Firewall rules configured

### Deployment

- [ ] Deploy code to server
- [ ] Run database migrations
- [ ] Restart services
- [ ] Verify health endpoints
- [ ] Test critical functionality
- [ ] Monitor error logs
- [ ] Check performance metrics

### Post-Deployment

- [ ] Verify SSL certificate
- [ ] Test all API endpoints
- [ ] Monitor error rates
- [ ] Check database connections
- [ ] Verify backups running
- [ ] Update documentation
- [ ] Notify team of deployment

## Environment Configuration

### Production Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/dbname
DB_PASSWORD=strong-password

# Application
NODE_ENV=production
PORT=4000
TRUST_PROXY=true

# Security
API_KEY_SECRET=strong-secret-key
JWT_SECRET=strong-jwt-secret

# SSL/TLS
HTTPS_ENABLED=true
SSL_CERT_PATH=/etc/letsencrypt/live/domain/fullchain.pem
SSL_KEY_PATH=/etc/letsencrypt/live/domain/privkey.pem

# Monitoring
SENTRY_DSN=https://your-dsn@sentry.io/project-id
LOG_LEVEL=info
ENABLE_FILE_LOGGING=true
LOG_DIR=/var/log/service-department

# External Services
SENDGRID_API_KEY=your-key
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
```

## Scaling Considerations

### Horizontal Scaling

1. **Load Balancer**
   - Use nginx or cloud load balancer
   - Distribute traffic across multiple backend instances

2. **Database**
   - Use connection pooling (already configured)
   - Consider read replicas for heavy read workloads
   - Monitor connection counts

3. **Caching**
   - Implement Redis for session storage
   - Cache frequently accessed data
   - Use CDN for static assets

### Vertical Scaling

1. **Increase Resources**
   - More CPU/RAM for backend
   - Larger database instance
   - More storage for logs/uploads

2. **Optimize**
   - Database query optimization
   - Code performance improvements
   - Reduce memory usage

## Troubleshooting

### Deployment Issues

**Service won't start:**
```bash
# Check logs
docker-compose logs backend
journalctl -u service-department-backend

# Check environment
docker-compose exec backend env
```

**Database connection fails:**
```bash
# Test connection
docker-compose exec backend npx prisma db pull

# Check database status
docker-compose ps postgres
```

**SSL certificate issues:**
```bash
# Check certificate
sudo certbot certificates

# Renew certificate
sudo certbot renew
```

## Related Documentation

- [Deployment Script](./DEPLOYMENT.md)
- [Configuration Guide](./CONFIGURATION.md)
- [Security Guide](./SECURITY.md)
- [Database Management](./DATABASE_MANAGEMENT.md)

