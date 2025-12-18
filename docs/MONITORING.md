# Monitoring & Logging Guide

## Logging

The application includes structured logging for:

- **Request Logging**: All API requests are logged with:
  - Request ID (for tracing)
  - Method and path
  - Response status and duration
  - API key ID (if authenticated)
  - IP address and user agent

- **Error Logging**: Errors are logged with:
  - Request ID
  - Error details
  - Stack trace (in development)

## Log Format

```
[2024-12-13T03:40:00.000Z] GET /api/v1/customers {
  requestId: 'req_1234567890_abc123',
  method: 'GET',
  path: '/api/v1/customers',
  statusCode: 200,
  duration: '45ms'
}
```

## Monitoring Endpoints

### Health Check
```
GET /
```

Returns:
```json
{
  "status": "ok",
  "message": "The Service Department backend is running.",
  "version": "1.0.0"
}
```

## Metrics to Monitor

1. **API Performance**
   - Response times
   - Error rates
   - Request volume

2. **Database**
   - Connection pool usage
   - Query performance
   - Migration status

3. **External Services**
   - OpenAI API usage
   - Plaid API status
   - Email service status
   - QuickBooks sync status

4. **Security**
   - Failed authentication attempts
   - Rate limit violations
   - API key usage patterns

## Production Monitoring

Recommended tools:
- **Application Logs**: Docker logs, file-based logging
- **Metrics**: Prometheus + Grafana (future)
- **Error Tracking**: Sentry (future)
- **Uptime Monitoring**: External service (UptimeRobot, etc.)

## Log Levels

- **INFO**: Normal operations, requests
- **WARN**: Non-critical issues, missing config
- **ERROR**: Errors, exceptions, failures

## Request Tracing

Each request gets a unique `requestId` that can be used to trace:
- Request → Response flow
- Related database queries
- External API calls
- Error occurrences

Use the request ID in error reports to correlate issues.










