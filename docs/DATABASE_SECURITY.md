# Database Security and Access Restrictions

This document outlines database security measures and access restrictions for the Service Department application.

## Overview

The PostgreSQL database contains sensitive business data and must be protected with multiple security layers.

## Security Measures

### 1. Authentication

#### Password-Based Authentication

Production databases use MD5 password authentication:

```sql
-- In postgresql.conf or via environment variable
POSTGRES_HOST_AUTH_METHOD=md5
```

#### Strong Passwords

- Minimum 16 characters
- Mix of uppercase, lowercase, numbers, and special characters
- Stored in environment variables, never in code
- Rotated regularly (every 90 days recommended)

### 2. Network Access Restrictions

#### Production Configuration

In production, database ports should **NOT** be exposed externally:

```yaml
# docker-compose.prod.yml
postgres:
  # ports:
  #   - "5432:5432"  # COMMENTED OUT in production
```

Database access is restricted to:
- Backend application containers (via Docker network)
- Authorized administrators (via VPN or SSH tunnel)

#### Development Configuration

In development, use non-standard ports to avoid conflicts:

```yaml
ports:
  - "5433:5432"  # External port 5433, internal 5432
```

### 3. Connection String Security

#### Environment Variables

Database connection strings are stored in environment variables:

```bash
# .env.production (NOT in version control)
DATABASE_URL=postgresql://username:password@postgres:5432/database?schema=public
```

#### Connection Pooling

Use connection pooling to limit concurrent connections:

```typescript
// Prisma configuration
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  pool = {
    min = 2
    max = 20
    timeout = 10
  }
}
```

### 4. Database User Management

#### Principle of Least Privilege

Create separate database users with minimal required permissions:

```sql
-- Application user (read/write to application schema only)
CREATE USER app_user WITH PASSWORD 'strong_password';
GRANT CONNECT ON DATABASE service_department TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Read-only user (for reporting/analytics)
CREATE USER readonly_user WITH PASSWORD 'strong_password';
GRANT CONNECT ON DATABASE service_department TO readonly_user;
GRANT USAGE ON SCHEMA public TO readonly_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly_user;

-- Admin user (for migrations, maintenance)
CREATE USER admin_user WITH PASSWORD 'strong_password';
GRANT ALL PRIVILEGES ON DATABASE service_department TO admin_user;
```

### 5. Row-Level Security (RLS)

Implement row-level security for multi-tenant data:

```sql
-- Enable RLS on sensitive tables
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own customers
CREATE POLICY customer_isolation ON customers
  FOR ALL
  USING (user_id = current_setting('app.current_user_id')::int);
```

### 6. Encryption

#### Encryption at Rest

- Use encrypted volumes for database data
- Enable PostgreSQL's built-in encryption
- Use filesystem-level encryption (LUKS, BitLocker)

```yaml
# docker-compose.prod.yml
volumes:
  postgres_data:
    driver: local
    driver_opts:
      type: "nfs"
      o: "addr=...,sec=krb5"  # Encrypted NFS
```

#### Encryption in Transit

- Use SSL/TLS for database connections
- Require SSL connections in production

```sql
-- Require SSL connections
ALTER SYSTEM SET ssl = on;
ALTER SYSTEM SET ssl_cert_file = '/var/lib/postgresql/ssl/server.crt';
ALTER SYSTEM SET ssl_key_file = '/var/lib/postgresql/ssl/server.key';
```

### 7. Access Control Lists (ACLs)

#### pg_hba.conf Configuration

Configure host-based authentication:

```conf
# TYPE  DATABASE        USER            ADDRESS                 METHOD
# Local connections
local   all             all                                     md5

# IPv4 local connections
host    all             all             127.0.0.1/32            md5

# Docker network connections
host    all             app_user        172.18.0.0/16           md5

# Reject all other connections
host    all             all             0.0.0.0/0               reject
```

### 8. Audit Logging

Enable audit logging for sensitive operations:

```sql
-- Enable logging
ALTER SYSTEM SET log_statement = 'all';
ALTER SYSTEM SET log_connections = on;
ALTER SYSTEM SET log_disconnections = on;
ALTER SYSTEM SET log_duration = on;
```

### 9. Backup Security

#### Encrypted Backups

Backups should be encrypted:

```bash
# Encrypted backup
pg_dump -Fc -h localhost -U admin_user service_department | \
  gpg --encrypt --recipient backup@servicedepartment.com > \
  backup_$(date +%Y%m%d).dump.gpg
```

#### Secure Backup Storage

- Store backups in encrypted storage
- Use separate credentials for backup access
- Test backup restoration regularly

### 10. Database Firewall Rules

#### Application-Level Firewall

Implement firewall rules at the application level:

```typescript
// Only allow connections from backend network
const allowedIPs = [
  '172.18.0.0/16',  // Docker network
  '10.0.0.0/8',     // Internal network
];

// Reject connections from other IPs
```

#### Network-Level Firewall

Configure firewall rules at the network level:

```bash
# iptables rules (example)
iptables -A INPUT -p tcp --dport 5432 -s 172.18.0.0/16 -j ACCEPT
iptables -A INPUT -p tcp --dport 5432 -j DROP
```

## Access Control Scripts

### Create Restricted User

```sql
-- scripts/create-restricted-user.sql
CREATE USER app_user WITH PASSWORD '${APP_USER_PASSWORD}';
GRANT CONNECT ON DATABASE service_department TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Set default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_user;
```

### Revoke Access

```sql
-- scripts/revoke-access.sql
REVOKE ALL PRIVILEGES ON DATABASE service_department FROM app_user;
REVOKE ALL PRIVILEGES ON SCHEMA public FROM app_user;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM app_user;
DROP USER IF EXISTS app_user;
```

## Monitoring and Alerts

### Connection Monitoring

Monitor database connections for suspicious activity:

```sql
-- View active connections
SELECT 
  pid,
  usename,
  application_name,
  client_addr,
  state,
  query_start,
  query
FROM pg_stat_activity
WHERE datname = 'service_department';
```

### Failed Login Attempts

Monitor and alert on failed login attempts:

```sql
-- Check PostgreSQL logs for failed connections
-- Set up log monitoring to alert on patterns like:
-- "password authentication failed"
-- "too many authentication failures"
```

## Security Checklist

- [ ] Strong database passwords set
- [ ] Database ports not exposed in production
- [ ] SSL/TLS enabled for connections
- [ ] Separate users with minimal privileges
- [ ] Row-level security enabled (if multi-tenant)
- [ ] Audit logging enabled
- [ ] Encrypted backups configured
- [ ] Firewall rules configured
- [ ] Connection pooling limits set
- [ ] Regular security audits scheduled
- [ ] Access logs monitored
- [ ] Backup restoration tested

## Incident Response

### Suspected Breach

1. **Immediately**: Revoke all database access
2. **Assess**: Review access logs for unauthorized connections
3. **Contain**: Change all database passwords
4. **Investigate**: Identify what data was accessed
5. **Notify**: Inform affected parties if required
6. **Remediate**: Fix security vulnerabilities
7. **Document**: Record incident and response

### Password Compromise

1. Change compromised password immediately
2. Review access logs for unauthorized use
3. Rotate all related credentials
4. Review and update security policies

## References

- [PostgreSQL Security Documentation](https://www.postgresql.org/docs/current/security.html)
- [OWASP Database Security](https://owasp.org/www-community/vulnerabilities/Insecure_Database_Access)
- [CIS PostgreSQL Benchmark](https://www.cisecurity.org/benchmark/postgresql)

