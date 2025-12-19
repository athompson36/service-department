# Monitoring & Observability Guide

Comprehensive guide for monitoring and observability in the Service Department Management System.

## Table of Contents

- [Overview](#overview)
- [Application Monitoring](#application-monitoring)
- [Error Tracking](#error-tracking)
- [Performance Monitoring](#performance-monitoring)
- [Uptime Monitoring](#uptime-monitoring)
- [Infrastructure Monitoring](#infrastructure-monitoring)
- [Alert Configuration](#alert-configuration)
- [Best Practices](#best-practices)

## Overview

The Service Department Management System includes comprehensive monitoring and observability capabilities:

- **Error Tracking**: Sentry integration for error tracking and alerting
- **Performance Monitoring**: Built-in performance logging and metrics
- **Health Monitoring**: Health check endpoints and database monitoring
- **Logging**: Structured JSON logging with request tracing
- **Metrics**: Application metrics and performance indicators

## Application Monitoring

### Sentry Error Tracking

**Status:** ✅ **Implemented**

Sentry is integrated for error tracking and monitoring.

#### Setup

1. **Get Sentry DSN:**
   - Sign up at [sentry.io](https://sentry.io)
   - Create a new project
   - Copy the DSN

2. **Configure Environment:**
   ```bash
   # backend/.env
   SENTRY_DSN=https://your-dsn@sentry.io/project-id
   NODE_ENV=production
   ```

3. **Initialize (Already Done):**
   ```typescript
   // backend/src/index.ts
   import { initializeErrorTracking } from './utils/errorTracking';
   initializeErrorTracking();
   ```

#### Features

- Automatic error capture
- Request context tracking
- Performance monitoring (traces)
- Release tracking
- User context
- Custom tags and breadcrumbs

#### Usage

```typescript
import { captureException, captureMessage } from './utils/errorTracking';

// Capture exception
try {
  // code
} catch (error) {
  captureException(error, { context: 'additional data' });
}

// Capture message
captureMessage('Something important happened', 'info');
```

### APM Integration

#### New Relic

**Setup Guide:**

1. **Install New Relic:**
   ```bash
   cd backend
   npm install newrelic
   ```

2. **Create Configuration:**
   ```javascript
   // backend/newrelic.js
   'use strict';

   exports.config = {
     app_name: ['Service Department'],
     license_key: process.env.NEW_RELIC_LICENSE_KEY,
     logging: {
       level: 'info',
     },
     allow_all_headers: true,
     attributes: {
       exclude: [
         'request.headers.cookie',
         'request.headers.authorization',
         'request.headers.proxyAuthorization',
         'request.headers.setCookie*',
         'request.headers.x*',
         'response.headers.cookie',
         'response.headers.authorization',
         'response.headers.proxyAuthorization',
         'response.headers.setCookie*',
         'response.headers.x*',
       ],
     },
   };
   ```

3. **Initialize in Application:**
   ```typescript
   // backend/src/index.ts (at the very top)
   if (process.env.NEW_RELIC_LICENSE_KEY) {
     require('newrelic');
   }
   ```

4. **Environment Variables:**
   ```bash
   NEW_RELIC_LICENSE_KEY=your-license-key
   NEW_RELIC_APP_NAME=Service Department
   ```

#### Datadog APM

**Setup Guide:**

1. **Install Datadog:**
   ```bash
   cd backend
   npm install dd-trace
   ```

2. **Initialize in Application:**
   ```typescript
   // backend/src/index.ts (at the very top)
   if (process.env.DD_SERVICE) {
     const tracer = require('dd-trace').init({
       service: process.env.DD_SERVICE || 'service-department',
       env: process.env.NODE_ENV || 'development',
       version: process.env.APP_VERSION || '1.0.0',
       logInjection: true,
     });
   }
   ```

3. **Environment Variables:**
   ```bash
   DD_SERVICE=service-department
   DD_ENV=production
   DD_VERSION=1.0.0
   DD_AGENT_HOST=localhost
   DD_TRACE_AGENT_PORT=8126
   ```

4. **Docker Setup:**
   ```yaml
   # docker-compose.yml
   services:
     backend:
       environment:
         - DD_SERVICE=service-department
         - DD_AGENT_HOST=datadog-agent
       depends_on:
         - datadog-agent
     
     datadog-agent:
       image: datadog/agent:latest
       environment:
         - DD_API_KEY=${DD_API_KEY}
         - DD_APM_ENABLED=true
       ports:
         - "8126:8126"
   ```

### Performance Monitoring

**Status:** ✅ **Implemented**

Built-in performance monitoring includes:

1. **Request Performance:**
   - Response time tracking
   - Request/response size
   - Database query timing

2. **Performance Logging:**
   ```typescript
   import { performanceLogger } from './utils/performanceLogger';
   
   performanceLogger.logOperation('database-query', {
     operation: 'findMany',
     model: 'Customer',
     duration: 45,
   });
   ```

3. **Metrics Endpoint:**
   ```
   GET /api/health/metrics
   ```

   Returns:
   ```json
   {
     "uptime": 3600,
     "memory": {
       "used": 150,
       "total": 512
     },
     "requests": {
       "total": 1000,
       "errors": 5,
       "avgResponseTime": 45
     }
   }
   ```

### Uptime Monitoring

#### External Services

Recommended uptime monitoring services:

1. **UptimeRobot** (Free tier available)
   - Monitor: `https://your-domain.com/`
   - Alert: Email, SMS, Slack
   - Interval: 5 minutes

2. **Pingdom**
   - Monitor: `https://your-domain.com/`
   - Alert: Email, SMS, webhook
   - Interval: 1 minute

3. **StatusCake**
   - Monitor: `https://your-domain.com/`
   - Alert: Email, SMS, webhook
   - Interval: 5 minutes

#### Health Check Endpoint

**Endpoint:** `GET /`

**Response:**
```json
{
  "status": "ok",
  "message": "Service Department backend is running.",
  "version": "1.0.0",
  "timestamp": "2024-12-18T12:00:00.000Z"
}
```

**Health Check with Database:**
```
GET /api/health
```

**Response:**
```json
{
  "status": "healthy",
  "database": {
    "status": "connected",
    "responseTime": 5
  },
  "timestamp": "2024-12-18T12:00:00.000Z"
}
```

## Infrastructure Monitoring

### Server Monitoring

#### System Metrics

Monitor server resources:

1. **CPU Usage:**
   ```bash
   # Using Node.js os module
   const os = require('os');
   const cpus = os.cpus();
   const loadAvg = os.loadavg();
   ```

2. **Memory Usage:**
   ```bash
   # Using Node.js process
   const memoryUsage = process.memoryUsage();
   ```

3. **Disk Usage:**
   ```bash
   # Using system commands
   df -h
   ```

#### Prometheus + Grafana

**Setup Guide:**

1. **Install Prometheus Client:**
   ```bash
   cd backend
   npm install prom-client
   ```

2. **Create Metrics Endpoint:**
   ```typescript
   // backend/src/routes/metrics.ts
   import { Router } from 'express';
   import { register, collectDefaultMetrics } from 'prom-client';
   
   collectDefaultMetrics();
   
   const router = Router();
   
   router.get('/', async (req, res) => {
     res.set('Content-Type', register.contentType);
     res.end(await register.metrics());
   });
   
   export default router;
   ```

3. **Docker Compose:**
   ```yaml
   services:
     prometheus:
       image: prom/prometheus:latest
       volumes:
         - ./prometheus.yml:/etc/prometheus/prometheus.yml
       ports:
         - "9090:9090"
     
     grafana:
       image: grafana/grafana:latest
       ports:
         - "3000:3000"
       environment:
         - GF_SECURITY_ADMIN_PASSWORD=admin
   ```

### Database Monitoring

**Status:** ✅ **Implemented**

Database monitoring includes:

1. **Connection Pool Monitoring:**
   ```typescript
   // backend/src/utils/databaseHealth.ts
   export async function getDatabaseHealth() {
     const pool = prisma.$connect();
     // Check connection pool stats
     return {
       status: 'connected',
       poolSize: pool.totalCount,
       idleConnections: pool.idleCount,
       activeConnections: pool.activeCount,
     };
   }
   ```

2. **Query Performance:**
   - Slow query logging
   - Query timing
   - Connection pool metrics

3. **Database Health Endpoint:**
   ```
   GET /api/health/database
   ```

### Network Monitoring

Monitor network metrics:

1. **Request Rate:**
   - Requests per second
   - Peak load times
   - Traffic patterns

2. **Response Times:**
   - P50, P95, P99 percentiles
   - Average response time
   - Slow endpoint identification

3. **Error Rates:**
   - Error rate by endpoint
   - Error rate trends
   - Error type distribution

## Alert Configuration

### Sentry Alerts

Configure in Sentry dashboard:

1. **Error Rate Alert:**
   - Trigger: Error rate > 5% in 5 minutes
   - Action: Email, Slack, PagerDuty

2. **New Issue Alert:**
   - Trigger: New error type detected
   - Action: Email notification

3. **Performance Alert:**
   - Trigger: P95 response time > 1s
   - Action: Slack notification

### Custom Alerts

#### Email Alerts

```typescript
// backend/src/utils/alerting.ts
import { sendEmail } from './emailService';

export async function sendAlert(
  severity: 'low' | 'medium' | 'high' | 'critical',
  message: string,
  context?: Record<string, any>
) {
  const subject = `[${severity.toUpperCase()}] Service Department Alert`;
  await sendEmail({
    to: process.env.ALERT_EMAIL,
    subject,
    text: `${message}\n\nContext: ${JSON.stringify(context, null, 2)}`,
  });
}
```

#### Slack Alerts

```typescript
import axios from 'axios';

export async function sendSlackAlert(
  message: string,
  severity: 'info' | 'warning' | 'error'
) {
  const color = {
    info: '#36a64f',
    warning: '#ffa500',
    error: '#ff0000',
  }[severity];

  await axios.post(process.env.SLACK_WEBHOOK_URL, {
    attachments: [{
      color,
      text: message,
      ts: Math.floor(Date.now() / 1000),
    }],
  });
}
```

### Alert Rules

Recommended alert rules:

1. **High Error Rate:**
   - Condition: Error rate > 5% for 5 minutes
   - Severity: High
   - Action: Page on-call engineer

2. **Database Connection Issues:**
   - Condition: Database health check fails
   - Severity: Critical
   - Action: Immediate notification

3. **High Response Time:**
   - Condition: P95 > 2s for 10 minutes
   - Severity: Medium
   - Action: Email notification

4. **Low Disk Space:**
   - Condition: Disk usage > 85%
   - Severity: High
   - Action: Email notification

5. **Service Down:**
   - Condition: Health check fails 3 times
   - Severity: Critical
   - Action: Page on-call engineer

## Best Practices

### Monitoring Strategy

1. **Key Metrics to Monitor:**
   - Error rate
   - Response time (P50, P95, P99)
   - Request rate
   - Database connection pool
   - Memory usage
   - CPU usage

2. **Alert Fatigue Prevention:**
   - Set appropriate thresholds
   - Use alert grouping
   - Implement alert escalation
   - Review and tune alerts regularly

3. **Log Retention:**
   - Keep logs for 30-90 days
   - Archive older logs
   - Compress archived logs

4. **Performance Baselines:**
   - Establish baseline metrics
   - Monitor for deviations
   - Set up trend alerts

### Dashboard Setup

Recommended dashboards:

1. **Application Overview:**
   - Request rate
   - Error rate
   - Response time
   - Active users

2. **Infrastructure:**
   - CPU usage
   - Memory usage
   - Disk usage
   - Network traffic

3. **Database:**
   - Connection pool
   - Query performance
   - Slow queries
   - Database size

4. **Errors:**
   - Error rate by type
   - Error rate by endpoint
   - Recent errors
   - Error trends

## Integration Examples

### Complete Monitoring Stack

```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"
  
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    depends_on:
      - prometheus
  
  loki:
    image: grafana/loki:latest
    ports:
      - "3100:3100"
  
  promtail:
    image: grafana/promtail:latest
    volumes:
      - ./logs:/var/log
      - ./promtail.yml:/etc/promtail/promtail.yml
    depends_on:
      - loki
```

## Resources

- [Sentry Documentation](https://docs.sentry.io/)
- [New Relic Documentation](https://docs.newrelic.com/)
- [Datadog Documentation](https://docs.datadoghq.com/)
- [Prometheus Documentation](https://prometheus.io/docs/)
- [Grafana Documentation](https://grafana.com/docs/)

