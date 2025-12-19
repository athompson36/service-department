# Deployment Operations Guide

Comprehensive guide for deployment operations including rollback, blue-green deployment, backup verification, and disaster recovery.

## Table of Contents

- [Overview](#overview)
- [Rollback Procedures](#rollback-procedures)
- [Blue-Green Deployment](#blue-green-deployment)
- [Backup Verification](#backup-verification)
- [Disaster Recovery](#disaster-recovery)
- [Recovery Testing](#recovery-testing)
- [Best Practices](#best-practices)

## Overview

This guide covers advanced deployment operations for production environments, ensuring zero-downtime deployments and quick recovery from issues.

### Key Concepts

- **Rollback**: Revert to a previous working version
- **Blue-Green Deployment**: Zero-downtime deployment strategy
- **Backup Verification**: Ensure backups are valid and restorable
- **Disaster Recovery**: Complete system recovery procedures

## Rollback Procedures

### Quick Rollback

Rollback to previous version:

```bash
# List available rollback points
./scripts/rollback.sh --list

# Rollback to specific version
./scripts/rollback.sh --version v1.2.3

# Rollback to specific commit
./scripts/rollback.sh --commit abc123

# Dry run (see what would happen)
./scripts/rollback.sh --version v1.2.3 --dry-run
```

### Manual Rollback

1. **Identify rollback point:**
   ```bash
   git log --oneline -10
   git tag -l
   ```

2. **Create backup:**
   ```bash
   ./scripts/database-backup.sh pre-rollback
   ```

3. **Checkout previous version:**
   ```bash
   git checkout v1.2.3
   ```

4. **Rebuild and restart:**
   ```bash
   docker-compose build backend
   docker-compose up -d backend
   ```

5. **Verify:**
   ```bash
   curl http://localhost:4000/api/health
   ```

### Database Rollback

Rollback database to previous state:

```bash
# Restore from backup
./scripts/rollback.sh --backup backups/backup_20241218_020000.sql
```

Or manually:

```bash
# Restore database
docker-compose exec -T postgres psql -U service_department service_department < backup.sql
```

### Rollback Checklist

- [ ] Identify rollback target (version/commit/backup)
- [ ] Create backup of current state
- [ ] Notify team of rollback
- [ ] Execute rollback
- [ ] Verify service health
- [ ] Test critical functionality
- [ ] Monitor error rates
- [ ] Document rollback reason

## Blue-Green Deployment

### Overview

Blue-Green deployment maintains two identical production environments:
- **Blue**: Current production environment
- **Green**: New version being deployed

Traffic is switched from blue to green once green is verified.

### Setup

1. **Create green docker-compose:**
   ```yaml
   # docker-compose.green.yml
   version: '3.8'
   services:
     backend:
       build: ./backend
       ports:
         - "4001:4000"  # Different port
       environment:
         - PORT=4000
         - DATABASE_URL=${DATABASE_URL}
   ```

2. **Configure Nginx:**
   ```nginx
   # /etc/nginx/sites-available/service-department
   upstream backend {
       server localhost:4000;  # Blue (current)
       # server localhost:4001;  # Green (uncomment to switch)
   }
   
   server {
       listen 80;
       server_name api.yourdomain.com;
       
       location / {
           proxy_pass http://backend;
       }
   }
   ```

### Deployment Process

1. **Deploy green:**
   ```bash
   ./scripts/blue-green-deploy.sh --deploy
   ```

2. **Verify green:**
   ```bash
   curl http://localhost:4001/api/health
   ```

3. **Switch traffic:**
   ```bash
   ./scripts/blue-green-deploy.sh --switch
   ```

4. **Monitor:**
   - Check error rates
   - Monitor performance
   - Verify functionality

5. **Rollback if needed:**
   ```bash
   ./scripts/blue-green-deploy.sh --rollback
   ```

6. **Cleanup (after verification):**
   ```bash
   ./scripts/blue-green-deploy.sh --cleanup
   ```

### Blue-Green Benefits

- **Zero downtime**: Switch traffic instantly
- **Quick rollback**: Switch back to blue if issues
- **Safe testing**: Test green before switching
- **Reduced risk**: Keep blue running during switch

## Backup Verification

### Verify Single Backup

```bash
# Check integrity
./scripts/verify-backup.sh --file backups/backup_20241218.sql --check-integrity

# Verify SQL syntax
./scripts/verify-backup.sh --file backups/backup_20241218.sql

# Test restore
./scripts/verify-backup.sh --file backups/backup_20241218.sql --restore-test
```

### Verify All Backups

```bash
# Verify all backups in backup directory
./scripts/verify-backup.sh --all
```

### Manual Verification

1. **Check file integrity:**
   ```bash
   # For compressed backups
   gzip -t backup.sql.gz
   
   # Check file size
   ls -lh backup.sql
   ```

2. **Verify SQL content:**
   ```bash
   # Check for SQL statements
   gunzip -c backup.sql.gz | head -20
   ```

3. **Test restore:**
   ```bash
   # Create test database
   createdb backup_test
   
   # Restore backup
   psql backup_test < backup.sql
   
   # Verify tables
   psql backup_test -c "\dt"
   
   # Cleanup
   dropdb backup_test
   ```

### Automated Verification

Add to cron for daily verification:

```bash
# Daily backup verification at 3 AM
0 3 * * * /path/to/scripts/verify-backup.sh --all
```

## Disaster Recovery

### Disaster Recovery Plan

#### 1. Preparation

- [ ] Regular automated backups
- [ ] Backup verification procedures
- [ ] Documented recovery procedures
- [ ] Tested recovery process
- [ ] Backup storage off-site
- [ ] Recovery time objectives (RTO) defined
- [ ] Recovery point objectives (RPO) defined

#### 2. Recovery Procedures

**Complete System Failure:**

1. **Assess damage:**
   ```bash
   # Check what's available
   docker-compose ps
   ps aux | grep node
   ```

2. **Restore from backup:**
   ```bash
   # Restore database
   ./scripts/database-restore.sh latest_backup.sql
   
   # Restore application
   git checkout stable-version
   docker-compose up -d --build
   ```

3. **Verify recovery:**
   ```bash
   # Health checks
   curl http://localhost:4000/api/health
   curl http://localhost:4000/api/health/database
   
   # Test critical functionality
   # Run smoke tests
   ```

**Database Corruption:**

1. **Stop application:**
   ```bash
   docker-compose stop backend
   ```

2. **Restore database:**
   ```bash
   ./scripts/database-restore.sh backup_before_corruption.sql
   ```

3. **Verify database:**
   ```bash
   ./scripts/database-integrity-check.js
   ```

4. **Restart application:**
   ```bash
   docker-compose start backend
   ```

**Data Loss:**

1. **Identify last good backup:**
   ```bash
   ls -lt backups/ | head -10
   ```

2. **Restore from backup:**
   ```bash
   ./scripts/database-restore.sh backup_20241218_020000.sql
   ```

3. **Replay transactions (if available):**
   - Check transaction logs
   - Replay from last backup

### Recovery Time Objectives (RTO)

- **Critical**: 1 hour
- **High**: 4 hours
- **Medium**: 24 hours
- **Low**: 72 hours

### Recovery Point Objectives (RPO)

- **Critical data**: 15 minutes (frequent backups)
- **Standard data**: 24 hours (daily backups)
- **Archive data**: 7 days (weekly backups)

## Recovery Testing

### Test Schedule

- **Monthly**: Database restore test
- **Quarterly**: Full disaster recovery test
- **Annually**: Complete system recovery test

### Recovery Test Procedure

1. **Create test environment:**
   ```bash
   # Use separate test server or Docker
   docker-compose -f docker-compose.test.yml up -d
   ```

2. **Simulate disaster:**
   ```bash
   # Stop services
   docker-compose down
   
   # Corrupt database (test only!)
   docker-compose exec postgres psql -c "DROP DATABASE service_department;"
   ```

3. **Execute recovery:**
   ```bash
   # Restore from backup
   ./scripts/database-restore.sh test_backup.sql
   
   # Restart services
   docker-compose up -d
   ```

4. **Verify recovery:**
   ```bash
   # Health checks
   ./scripts/verify-backup.sh --restore-test
   
   # Functional tests
   npm test
   ```

5. **Document results:**
   - Recovery time
   - Issues encountered
   - Improvements needed

### Recovery Test Checklist

- [ ] Backup restoration works
- [ ] Database integrity verified
- [ ] Application starts correctly
- [ ] All services operational
- [ ] Data integrity confirmed
- [ ] Performance acceptable
- [ ] Recovery time within RTO

## Best Practices

### 1. Always Backup Before Deployment

```bash
# Automatic backup before deploy
./scripts/database-backup.sh pre-deploy-$(date +%Y%m%d)
```

### 2. Test Rollback Procedures

- Test rollback in staging
- Document rollback steps
- Keep rollback scripts updated

### 3. Monitor After Deployment

- Watch error rates
- Monitor performance metrics
- Check database health
- Verify critical functionality

### 4. Gradual Rollout

- Deploy to staging first
- Test thoroughly
- Deploy to production
- Monitor closely
- Rollback if needed

### 5. Document Everything

- Deployment procedures
- Rollback procedures
- Recovery procedures
- Known issues and fixes

### 6. Regular Testing

- Test backups regularly
- Test restore procedures
- Practice disaster recovery
- Update procedures based on tests

## Emergency Contacts

Maintain a list of emergency contacts:

- **On-call Engineer**: [Contact]
- **Database Administrator**: [Contact]
- **DevOps Team**: [Contact]
- **Management**: [Contact]

## Resources

- [Rollback Script](../scripts/rollback.sh)
- [Blue-Green Deploy Script](../scripts/blue-green-deploy.sh)
- [Backup Verification Script](../scripts/verify-backup.sh)
- [Database Backup Script](../scripts/database-backup.sh)
- [Production Deployment Guide](./PRODUCTION_DEPLOYMENT.md)

