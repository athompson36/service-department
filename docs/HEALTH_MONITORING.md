# Health Monitoring System

Comprehensive health monitoring for all API endpoints and database connections.

## Features

- **Real-time Endpoint Monitoring**: Tracks response times, success rates, and error rates for all endpoints
- **Database Health Checks**: Monitors database connection status, query performance, and connection pool metrics
- **System Metrics**: Tracks memory usage, CPU usage, and system uptime
- **Automatic Metrics Collection**: Middleware automatically records metrics for all requests
- **Admin Dashboard**: Beautiful visualizations and detailed analytics

## API Endpoints

### Public Endpoints

- `GET /api/health` - Basic health check (public, no auth required)
  - Returns: `{ status: 'ok'|'degraded'|'down', database: 'healthy'|'degraded'|'down', timestamp }`

### Authenticated Endpoints (Admin Only)

- `GET /api/health/system` - Complete system health
  - Returns: System health, database health, endpoint health, memory, CPU, uptime

- `GET /api/health/database` - Database health check
  - Returns: Database status, response time, connection count, query time

- `GET /api/health/endpoints` - All endpoint health metrics
  - Returns: List of all endpoints with status, response times, success/error rates

- `GET /api/health/endpoints/:method/:path` - Detailed metrics for specific endpoint
  - Returns: Detailed metrics for a specific endpoint

- `GET /api/health/metrics` - Aggregated metrics
  - Returns: Overview statistics, top endpoints, slowest endpoints, most errors

## Health Status Levels

- **healthy**: Endpoint is functioning normally
  - Success rate > 95%
  - Response time < 1000ms

- **degraded**: Endpoint is experiencing issues but still functional
  - Success rate 80-95%
  - Response time 1000-5000ms

- **down**: Endpoint is not functioning
  - Success rate < 80%
  - Response time > 5000ms

## Metrics Storage

Metrics are stored in-memory with automatic cleanup of data older than 24 hours. For production, consider using Redis or a time-series database for persistent storage.

## Integration

The health monitoring middleware is automatically applied to all routes. No additional configuration is required.

## Usage in Admin Dashboard

The macOS admin dashboard provides:
- Real-time health monitoring
- Interactive charts and visualizations
- Detailed endpoint analysis
- System resource monitoring
- Alert notifications for degraded/down endpoints









