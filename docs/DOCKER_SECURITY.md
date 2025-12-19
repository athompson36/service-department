# Docker Security Best Practices

This document outlines Docker security best practices implemented for the Service Department application.

## Overview

The production Docker configuration (`docker-compose.prod.yml`) implements multiple security layers to protect the application and data.

## Security Features

### 1. Non-Root User Execution

All containers run as non-root users to minimize the impact of potential security breaches.

```yaml
user: "1000:1000"  # Backend
user: "999:999"    # PostgreSQL
user: "101:101"    # Nginx
```

### 2. Read-Only Root Filesystem

Containers use read-only root filesystems with temporary filesystems (`tmpfs`) for writable directories.

```yaml
read_only: true
tmpfs:
  - /tmp
  - /var/run
```

### 3. Resource Limits

CPU and memory limits prevent resource exhaustion attacks.

```yaml
deploy:
  resources:
    limits:
      cpus: '2'
      memory: 2G
    reservations:
      cpus: '0.5'
      memory: 512M
```

### 4. Capability Dropping

Containers drop all capabilities and add only what's necessary.

```yaml
cap_drop:
  - ALL
cap_add:
  - CHOWN
  - SETGID
  - SETUID
```

### 5. Security Options

Prevent privilege escalation.

```yaml
security_opt:
  - no-new-privileges:true
```

### 6. Network Isolation

Services are isolated in separate networks with controlled access.

```yaml
networks:
  backend-network:
    internal: false  # Can be set to true for complete isolation
  frontend-network:
    internal: false
```

### 7. Secrets Management

Sensitive data is managed through environment variables or Docker Secrets (in Swarm mode).

**Never commit secrets to version control!**

```yaml
env_file:
  - backend/.env.production  # Not in version control
environment:
  DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/...
```

### 8. Health Checks

Regular health checks ensure services are running correctly.

```yaml
healthcheck:
  test: ["CMD", "node", "healthcheck.js"]
  interval: 30s
  timeout: 10s
  retries: 3
```

### 9. Database Security

- Database ports are not exposed externally in production
- Authentication method set to `md5` (password-based)
- Strong passwords required via environment variables

### 10. Image Security

- Use official, minimal base images (Alpine Linux)
- Regularly update base images
- Scan images for vulnerabilities

## Production Deployment Checklist

- [ ] Set strong `DB_PASSWORD` environment variable
- [ ] Configure `backend/.env.production` with all required secrets
- [ ] Review and adjust resource limits based on workload
- [ ] Enable SSL/TLS in Nginx configuration
- [ ] Configure firewall rules
- [ ] Set up log rotation
- [ ] Enable monitoring and alerting
- [ ] Review and test security configurations
- [ ] Set up automated security scanning
- [ ] Configure backup and recovery procedures

## Security Scanning

### Scan Images for Vulnerabilities

```bash
# Using Trivy
trivy image service-department-backend:latest

# Using Docker Scout
docker scout cves service-department-backend:latest
```

### Scan Dockerfile

```bash
# Using Hadolint
hadolint backend/Dockerfile.prod
```

## Additional Security Measures

### 1. Use Docker Secrets (Swarm Mode)

For Docker Swarm deployments, use Docker Secrets:

```yaml
secrets:
  db_password:
    external: true
services:
  postgres:
    secrets:
      - db_password
```

### 2. Enable Content Trust

Enable Docker Content Trust to verify image signatures:

```bash
export DOCKER_CONTENT_TRUST=1
docker pull service-department-backend:latest
```

### 3. Use Multi-Stage Builds

Production Dockerfiles should use multi-stage builds to minimize image size and attack surface.

### 4. Regular Updates

- Keep base images updated
- Monitor security advisories
- Apply patches promptly

### 5. Logging and Monitoring

- Enable container logging
- Monitor for suspicious activity
- Set up alerts for security events

## Development vs Production

### Development (`docker-compose.yml`)

- Ports exposed for easy access
- Volume mounts for hot reloading
- Less restrictive security settings
- Development environment variables

### Production (`docker-compose.prod.yml`)

- No direct port exposure (use reverse proxy)
- Read-only filesystems
- Strict security options
- Production environment variables
- Resource limits
- Health checks

## Troubleshooting

### Container Won't Start

If a container fails to start with security restrictions:

1. Check logs: `docker logs service-department-backend-prod`
2. Verify user permissions
3. Check tmpfs mounts
4. Review capability requirements

### Permission Denied Errors

If you see permission errors:

1. Verify user IDs match between host and container
2. Check volume mount permissions
3. Ensure tmpfs directories are writable

## References

- [Docker Security Best Practices](https://docs.docker.com/engine/security/)
- [CIS Docker Benchmark](https://www.cisecurity.org/benchmark/docker)
- [OWASP Docker Security](https://owasp.org/www-project-docker-top-10/)

