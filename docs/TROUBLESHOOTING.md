# Troubleshooting Guide

## Common Issues and Solutions

### Backend Issues

#### Server Won't Start

**Symptoms:**
- Error when running `npm start` or `npm run dev`
- Port already in use error

**Solutions:**
1. Check if port is already in use:
   ```bash
   lsof -i :4000
   ```
2. Change PORT in .env file
3. Kill the process using the port:
   ```bash
   kill -9 <PID>
   ```

#### Database Connection Errors

**Symptoms:**
- "Can't reach database server" error
- Prisma connection errors

**Solutions:**
1. Verify PostgreSQL is running:
   ```bash
   # macOS
   brew services list
   
   # Linux
   sudo systemctl status postgresql
   ```

2. Check DATABASE_URL in .env:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/database"
   ```

3. Test connection:
   ```bash
   psql $DATABASE_URL
   ```

4. Verify database exists:
   ```bash
   createdb service_department
   ```

#### Prisma Client Errors

**Symptoms:**
- "Cannot find module '@prisma/client'"
- Prisma client not generated

**Solutions:**
```bash
cd backend
npx prisma generate
```

#### Migration Errors

**Symptoms:**
- Migration fails
- Schema drift errors

**Solutions:**
1. Reset database (development only):
   ```bash
   npx prisma migrate reset
   ```

2. Create new migration:
   ```bash
   npx prisma migrate dev --name fix_migration
   ```

3. Apply pending migrations:
   ```bash
   npx prisma migrate deploy
   ```

### API Issues

#### Authentication Errors

**Symptoms:**
- 401 Unauthorized errors
- API key not working

**Solutions:**
1. Verify API key format: `tsd_` followed by 64 hex characters
2. Check API key is active in database
3. Verify header name: `x-api-key` or `Authorization: Bearer`
4. Check API key permissions

#### Validation Errors

**Symptoms:**
- 400 Bad Request with validation errors
- Fields marked as invalid

**Solutions:**
1. Check request body format (JSON)
2. Verify required fields are present
3. Check field types match expected format
4. Review error message for specific field issues

#### Rate Limit Errors

**Symptoms:**
- 429 Too Many Requests
- Rate limit exceeded

**Solutions:**
1. Wait for rate limit window to reset
2. Reduce request frequency
3. Contact administrator to increase rate limits
4. Implement exponential backoff in client

### Frontend Issues

#### Admin Dashboard Won't Load

**Symptoms:**
- Blank page
- Connection errors

**Solutions:**
1. Check backend is running
2. Verify REACT_APP_API_URL in .env
3. Check browser console for errors
4. Clear browser cache
5. Check CORS configuration

#### Mobile App Connection Issues

**Symptoms:**
- Can't connect to API
- Network errors

**Solutions:**
1. Verify EXPO_PUBLIC_API_URL in .env
2. Check device can reach API URL
3. Verify API is accessible from mobile network
4. Check firewall rules

### Database Issues

#### Slow Queries

**Symptoms:**
- API responses are slow
- Database queries timeout

**Solutions:**
1. Add database indexes:
   ```bash
   npx prisma migrate dev --name add_indexes
   ```

2. Review query performance:
   ```bash
   npx prisma studio
   ```

3. Check database connection pool size
4. Consider read replicas for heavy read operations

#### Data Not Saving

**Symptoms:**
- Changes not persisting
- Data reverts after refresh

**Solutions:**
1. Check for validation errors
2. Verify database connection
3. Check transaction rollbacks
4. Review error logs

### Integration Issues

#### OpenAI API Errors

**Symptoms:**
- AI features not working
- OpenAI API errors

**Solutions:**
1. Verify OPENAI_API_KEY in .env
2. Check API key is valid and has credits
3. Review rate limits
4. Check API status

#### Email Not Sending

**Symptoms:**
- Emails not delivered
- Email service errors

**Solutions:**
1. Verify email service configuration
2. Check SMTP settings
3. Review email service logs
4. Verify sender email is configured

#### QuickBooks Sync Issues

**Symptoms:**
- QuickBooks sync fails
- Connection errors

**Solutions:**
1. Verify QuickBooks credentials
2. Check OAuth token is valid
3. Review QuickBooks API status
4. Check sync logs

## Performance Issues

### Slow API Responses

**Solutions:**
1. Add database indexes
2. Optimize queries
3. Enable response caching
4. Use connection pooling
5. Review N+1 query problems

### High Memory Usage

**Solutions:**
1. Review memory leaks
2. Check for large data loads
3. Implement pagination
4. Review image/file sizes
5. Monitor with profiling tools

### High CPU Usage

**Solutions:**
1. Review CPU-intensive operations
2. Optimize algorithms
3. Use background jobs for heavy tasks
4. Scale horizontally if needed

## Logging and Debugging

### Enable Debug Logging

Set in .env:
```env
LOG_LEVEL=debug
NODE_ENV=development
```

### View Logs

**File logs:**
```bash
tail -f backend/logs/app-info-$(date +%Y-%m-%d).log
```

**Docker logs:**
```bash
docker-compose logs -f backend
```

### Debug Mode

Start backend in debug mode:
```bash
NODE_ENV=development LOG_LEVEL=debug npm run dev
```

## Getting Help

### Before Asking for Help

1. Check this troubleshooting guide
2. Review error logs
3. Check documentation
4. Search existing issues
5. Review recent changes

### When Reporting Issues

Include:
- Error messages
- Steps to reproduce
- Environment details
- Logs (sanitized)
- Expected vs actual behavior

### Resources

- [API Documentation](./API_DOCUMENTATION.md)
- [Developer Guide](./DEVELOPER_GUIDE.md)
- [Setup Guide](./SETUP_INSTALLATION.md)
- [FAQ](./FAQ.md)

## Emergency Procedures

### Database Backup

```bash
# Backup
pg_dump $DATABASE_URL > backup.sql

# Restore
psql $DATABASE_URL < backup.sql
```

### Rollback Deployment

```bash
# Revert to previous version
git checkout <previous-commit>
npm install
npm run build
npm start
```

### Clear All Data (Development Only)

```bash
npx prisma migrate reset
```

**Warning:** This deletes all data!

