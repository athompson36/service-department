# Error Tracking & Logging Setup Guide

This guide explains how to configure error tracking (Sentry) and file-based logging for the Service Department backend.

---

## 📋 Table of Contents

1. [Sentry Error Tracking](#sentry-error-tracking)
2. [File-Based Logging](#file-based-logging)
3. [Retry Logic](#retry-logic)
4. [Configuration](#configuration)

---

## 🔍 Sentry Error Tracking

Sentry provides real-time error tracking and monitoring for production applications.

### Installation

```bash
cd backend
npm install @sentry/node
```

### Setup

1. **Create a Sentry Account**
   - Go to https://sentry.io
   - Create a new project (Node.js)
   - Copy your DSN

2. **Configure Environment Variables**
   ```env
   SENTRY_DSN=https://your-dsn@sentry.io/project-id
   ```

3. **Initialize (Already Done)**
   - Error tracking is automatically initialized in `src/index.ts`
   - Errors are automatically captured by the error handler middleware

### Features

- **Automatic Error Capture**: All unhandled errors are automatically sent to Sentry
- **User Context**: User information is automatically attached to errors
- **Breadcrumbs**: Request details are tracked as breadcrumbs
- **Transaction Tracking**: Performance monitoring for critical operations
- **Operational Error Filtering**: Expected errors (validation, not found) are filtered out

### Usage Examples

#### Manual Error Capture

```typescript
import { captureException, captureMessage } from '../utils/errorTracking';

try {
  // Some operation
} catch (error) {
  captureException(error, {
    operation: 'processPayment',
    userId: user.id,
  });
}
```

#### Add User Context

```typescript
import { setUserContext, clearUserContext } from '../utils/errorTracking';

// Set user context for authenticated requests
setUserContext(user.id, user.email, user.username);

// Clear when user logs out
clearUserContext();
```

#### Add Breadcrumbs

```typescript
import { addBreadcrumb } from '../utils/errorTracking';

addBreadcrumb('Processing payment', 'payment', 'info', {
  amount: 100.00,
  customerId: '123',
});
```

#### Transaction Tracking

```typescript
import { withTransaction } from '../utils/errorTracking';

const result = await withTransaction(
  'Process Invoice',
  'invoice.process',
  async () => {
    // Your operation
    return await processInvoice(invoiceId);
  }
);
```

---

## 📁 File-Based Logging

The logger now supports writing logs to files for production environments.

### Configuration

```env
# Enable file logging
ENABLE_FILE_LOGGING=true

# Log directory (default: ./logs)
LOG_DIR=./logs

# Log format (json or text)
LOG_FORMAT=json

# Log level (DEBUG, INFO, WARN, ERROR)
LOG_LEVEL=INFO
```

### Log Files

Logs are written to separate files by level and date:
- `logs/app-debug-2025-12-18.log`
- `logs/app-info-2025-12-18.log`
- `logs/app-warn-2025-12-18.log`
- `logs/app-error-2025-12-18.log`

### Log Format

In production or when `LOG_FORMAT=json`, logs are written as JSON:
```json
{
  "timestamp": "2025-12-18T22:00:00.000Z",
  "level": "ERROR",
  "message": "Database connection failed",
  "context": "DatabaseService",
  "error": {
    "name": "ConnectionError",
    "message": "Connection timeout",
    "stack": "..."
  }
}
```

### Log Rotation

Log files are automatically rotated daily. For production, consider:
- Using a log rotation tool (logrotate, etc.)
- Setting up log retention policies
- Archiving old logs

---

## 🔄 Retry Logic

The retry utility provides automatic retry with exponential backoff for transient failures.

### Basic Usage

```typescript
import { retry } from '../utils/retry';

const result = await retry(async () => {
  return await externalApiCall();
}, {
  maxAttempts: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  backoffMultiplier: 2,
});
```

### Custom Retry Logic

```typescript
import { retry } from '../utils/retry';

const result = await retry(async () => {
  return await externalApiCall();
}, {
  maxAttempts: 5,
  retryableErrors: (error) => {
    // Only retry on specific errors
    return error.message.includes('timeout') || 
           error.message.includes('ECONNRESET');
  },
});
```

### Circuit Breaker Pattern

```typescript
import { CircuitBreaker } from '../utils/retry';

const circuitBreaker = new CircuitBreaker(
  5,    // failure threshold
  60000, // timeout (1 minute)
  30000  // reset timeout (30 seconds)
);

try {
  const result = await circuitBreaker.execute(async () => {
    return await externalServiceCall();
  });
} catch (error) {
  if (circuitBreaker.getState() === 'open') {
    // Circuit is open - service is unavailable
    // Use fallback or cached data
  }
}
```

### Retryable Errors

By default, the following errors are considered retryable:
- Network errors (ECONNRESET, ETIMEDOUT, ENOTFOUND, ECONNREFUSED)
- HTTP status codes: 429, 500, 502, 503, 504
- Rate limiting errors
- Timeout errors

---

## ⚙️ Configuration

### Environment Variables

```env
# Error Tracking
SENTRY_DSN=https://your-dsn@sentry.io/project-id

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=json
ENABLE_FILE_LOGGING=true
LOG_DIR=./logs
```

### Production Recommendations

1. **Error Tracking**
   - Set up Sentry alerts for critical errors
   - Configure release tracking
   - Set up performance monitoring

2. **Logging**
   - Enable file logging
   - Use JSON format for log aggregation
   - Set up log rotation
   - Configure log retention (30-90 days)

3. **Retry Logic**
   - Use circuit breakers for external services
   - Configure appropriate retry limits
   - Monitor retry rates

---

## 📊 Monitoring

### Sentry Dashboard

Monitor errors in real-time:
- Error frequency and trends
- Affected users
- Stack traces and context
- Performance metrics

### Log Aggregation

For production, consider:
- **ELK Stack** (Elasticsearch, Logstash, Kibana)
- **CloudWatch** (AWS)
- **Datadog**
- **New Relic**

These tools can ingest JSON logs from the file system or directly from stdout.

---

## 🔒 Security Considerations

1. **Sentry DSN**: Keep your DSN secret. Never commit it to version control.
2. **Log Files**: Ensure log files have proper permissions (read-only for application).
3. **PII Data**: Be careful not to log sensitive information (passwords, SSN, etc.).
4. **Error Details**: In production, error details are sanitized to prevent information leakage.

---

## 🐛 Troubleshooting

### Sentry Not Capturing Errors

1. Check that `SENTRY_DSN` is set correctly
2. Verify Sentry initialization in logs
3. Check Sentry dashboard for project status

### Log Files Not Created

1. Check `ENABLE_FILE_LOGGING=true`
2. Verify `LOG_DIR` is writable
3. Check file permissions

### Retry Not Working

1. Verify error is retryable (check error message)
2. Check retry configuration
3. Review retry logs

---

## 📚 Additional Resources

- [Sentry Documentation](https://docs.sentry.io/platforms/node/)
- [Node.js Logging Best Practices](https://www.loggly.com/ultimate-guide/node-logging-basics/)
- [Circuit Breaker Pattern](https://martinfowler.com/bliki/CircuitBreaker.html)

---

**Last Updated**: December 18, 2025

