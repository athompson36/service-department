# Scalability Guide

Comprehensive guide for scaling the Service Department Management System.

## Table of Contents

- [Overview](#overview)
- [Performance Optimization](#performance-optimization)
- [Caching Strategy](#caching-strategy)
- [Database Optimization](#database-optimization)
- [CDN Configuration](#cdn-configuration)
- [Load Balancing](#load-balancing)
- [Horizontal Scaling](#horizontal-scaling)
- [Database Sharding](#database-sharding)
- [Microservices Migration](#microservices-migration)

## Overview

This guide covers strategies and best practices for scaling the Service Department system to handle increased load, users, and data volume.

### Current Architecture

- **Backend**: Node.js/Express REST API
- **Database**: PostgreSQL with Prisma ORM
- **Caching**: Redis (optional, falls back to in-memory)
- **Admin App**: Electron desktop application
- **Mobile App**: React Native mobile application

### Scaling Dimensions

1. **Vertical Scaling**: Increase server resources (CPU, RAM)
2. **Horizontal Scaling**: Add more servers/instances
3. **Database Scaling**: Optimize queries, add indexes, sharding
4. **Caching**: Reduce database load with caching
5. **CDN**: Offload static assets

## Performance Optimization

### Database Query Optimization

#### 1. Use Indexes

Ensure indexes exist on frequently queried columns:

```sql
-- Example: Index on customer email for fast lookups
CREATE INDEX idx_customer_email ON customers(email);

-- Example: Index on job status and date for filtering
CREATE INDEX idx_job_status_date ON jobs(status, scheduled_date);

-- Example: Composite index for common queries
CREATE INDEX idx_invoice_customer_date ON invoices(customer_id, created_at);
```

#### 2. Query Optimization Best Practices

**Use Select Specific Fields:**
```typescript
// ❌ Bad: Selects all fields
const customers = await prisma.customer.findMany();

// ✅ Good: Select only needed fields
const customers = await prisma.customer.findMany({
  select: {
    id: true,
    name: true,
    email: true,
  },
});
```

**Use Pagination:**
```typescript
// ✅ Always paginate large result sets
const customers = await prisma.customer.findMany({
  skip: (page - 1) * limit,
  take: limit,
});
```

**Avoid N+1 Queries:**
```typescript
// ❌ Bad: N+1 queries
const jobs = await prisma.job.findMany();
for (const job of jobs) {
  const customer = await prisma.customer.findUnique({
    where: { id: job.customerId },
  });
}

// ✅ Good: Use include
const jobs = await prisma.job.findMany({
  include: {
    customer: true,
  },
});
```

**Use Raw Queries for Complex Operations:**
```typescript
// For complex aggregations, use raw SQL
const result = await prisma.$queryRaw`
  SELECT 
    DATE(created_at) as date,
    COUNT(*) as count,
    SUM(total) as revenue
  FROM invoices
  WHERE created_at >= ${startDate}
  GROUP BY DATE(created_at)
  ORDER BY date DESC
`;
```

#### 3. Database Connection Pooling

Configure Prisma connection pooling:

```prisma
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  // Connection pool settings
  connection_limit = 10
  pool_timeout = 20
}
```

Or use PgBouncer for connection pooling:

```env
# Use PgBouncer connection string
DATABASE_URL=postgresql://user:pass@pgbouncer:6432/db?pgbouncer=true
```

### Application-Level Optimization

#### 1. Response Compression

Already implemented with `compression` middleware:

```typescript
app.use(compression({
  level: 6,
  threshold: 1024, // Only compress > 1KB
}));
```

#### 2. Request Size Limits

Already implemented:

```typescript
app.use(express.json({ limit: '10mb' }));
app.use(requestSizeLimit(10 * 1024 * 1024));
```

#### 3. Async Operations

Use async/await properly:

```typescript
// ✅ Good: Parallel operations
const [customers, jobs, invoices] = await Promise.all([
  prisma.customer.findMany(),
  prisma.job.findMany(),
  prisma.invoice.findMany(),
]);
```

## Caching Strategy

### Current Implementation

The system includes a `CacheService` with:
- **Redis support** (when `REDIS_URL` is configured)
- **In-memory fallback** (when Redis is unavailable)
- **TTL support** for automatic expiration
- **Cache invalidation** methods

### Caching Best Practices

#### 1. Cache Frequently Accessed Data

```typescript
import { cacheService } from './services/cacheService';

// Cache customer data
async function getCustomer(id: string) {
  const cacheKey = `customer:${id}`;
  
  // Try cache first
  const cached = await cacheService.get(cacheKey);
  if (cached) {
    return cached;
  }
  
  // Fetch from database
  const customer = await prisma.customer.findUnique({
    where: { id },
  });
  
  // Cache for 5 minutes
  await cacheService.set(cacheKey, customer, 300);
  
  return customer;
}
```

#### 2. Cache Expensive Queries

```typescript
// Cache report data
async function getRevenueReport(startDate: Date, endDate: Date) {
  const cacheKey = `report:revenue:${startDate}:${endDate}`;
  
  const cached = await cacheService.get(cacheKey);
  if (cached) return cached;
  
  const report = await generateRevenueReport(startDate, endDate);
  
  // Cache for 1 hour
  await cacheService.set(cacheKey, report, 3600);
  
  return report;
}
```

#### 3. Cache Invalidation

```typescript
// Invalidate cache when data changes
async function updateCustomer(id: string, data: any) {
  await prisma.customer.update({
    where: { id },
    data,
  });
  
  // Invalidate cache
  await cacheService.delete(`customer:${id}`);
  await cacheService.deletePattern('customers:*'); // Invalidate list caches
}
```

#### 4. Cache Layers

- **L1 (Application)**: In-memory cache for hot data
- **L2 (Redis)**: Distributed cache for shared data
- **L3 (Database)**: Source of truth

### Recommended Cache Keys

```typescript
// Customer data
`customer:${id}`
`customers:list:${page}:${limit}`

// Job data
`job:${id}`
`jobs:customer:${customerId}`

// Reports
`report:revenue:${startDate}:${endDate}`
`report:performance:${period}`

// System data
`system:health`
`system:metrics`
```

## Database Optimization

### Index Strategy

#### Primary Indexes (Already in Schema)

- Primary keys (automatic)
- Foreign keys (automatic with Prisma)

#### Recommended Additional Indexes

```sql
-- Customer lookups
CREATE INDEX idx_customer_email ON customers(email);
CREATE INDEX idx_customer_phone ON customers(phone);
CREATE INDEX idx_customer_created ON customers(created_at);

-- Job queries
CREATE INDEX idx_job_customer ON jobs(customer_id);
CREATE INDEX idx_job_status ON jobs(status);
CREATE INDEX idx_job_scheduled ON jobs(scheduled_date);
CREATE INDEX idx_job_status_date ON jobs(status, scheduled_date);

-- Invoice queries
CREATE INDEX idx_invoice_customer ON invoices(customer_id);
CREATE INDEX idx_invoice_status ON invoices(status);
CREATE INDEX idx_invoice_due_date ON invoices(due_date);
CREATE INDEX idx_invoice_created ON invoices(created_at);

-- Quote queries
CREATE INDEX idx_quote_customer ON quotes(customer_id);
CREATE INDEX idx_quote_status ON quotes(status);
CREATE INDEX idx_quote_valid_until ON quotes(valid_until);
```

### Query Performance Monitoring

Use Prisma's query logging:

```typescript
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
  log = ["query", "error", "warn"]
}
```

Or enable in code:

```typescript
const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'error' },
  ],
});

prisma.$on('query', (e) => {
  if (e.duration > 1000) { // Log slow queries > 1s
    logger.warn('Slow query detected', {
      query: e.query,
      duration: e.duration,
    });
  }
});
```

### Database Maintenance

#### Regular Maintenance Tasks

1. **VACUUM**: Reclaim storage
   ```sql
   VACUUM ANALYZE;
   ```

2. **REINDEX**: Rebuild indexes
   ```sql
   REINDEX DATABASE service_department;
   ```

3. **Statistics Update**
   ```sql
   ANALYZE;
   ```

#### Automated Maintenance Script

```bash
#!/bin/bash
# scripts/database-maintenance.sh

psql $DATABASE_URL << EOF
VACUUM ANALYZE;
REINDEX DATABASE service_department;
EOF
```

Schedule with cron:
```bash
# Weekly maintenance at 2 AM Sunday
0 2 * * 0 /path/to/scripts/database-maintenance.sh
```

## CDN Configuration

### Static Assets

For production, serve static assets via CDN:

#### Option 1: CloudFront (AWS)

1. Create S3 bucket for static assets
2. Create CloudFront distribution
3. Update asset URLs in application

#### Option 2: Cloudflare

1. Add domain to Cloudflare
2. Enable CDN
3. Configure caching rules

#### Option 3: Vercel/Netlify

For frontend applications, use Vercel or Netlify CDN automatically.

### CDN Configuration Example

```typescript
// config/cdn.ts
export const cdnConfig = {
  baseUrl: process.env.CDN_BASE_URL || '',
  enabled: process.env.NODE_ENV === 'production',
};

// Usage
const imageUrl = cdnConfig.enabled
  ? `${cdnConfig.baseUrl}/images/${filename}`
  : `/images/${filename}`;
```

## Load Balancing

### Nginx Load Balancer

```nginx
# /etc/nginx/sites-available/service-department
upstream backend {
    least_conn;  # Use least connections algorithm
    server 127.0.0.1:4000;
    server 127.0.0.1:4001;
    server 127.0.0.1:4002;
}

server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Docker Compose with Multiple Instances

```yaml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
    depends_on:
      - backend1
      - backend2
      - backend3

  backend1:
    build: ./backend
    environment:
      - PORT=4000
    # ... other config

  backend2:
    build: ./backend
    environment:
      - PORT=4001
    # ... other config

  backend3:
    build: ./backend
    environment:
      - PORT=4002
    # ... other config
```

## Horizontal Scaling

### Stateless Application Design

The application is designed to be stateless:
- No session storage in application
- API key authentication (stateless)
- Database as single source of truth

### Scaling Steps

1. **Add More Backend Instances**
   ```bash
   # Run multiple instances
   PORT=4000 npm start &
   PORT=4001 npm start &
   PORT=4002 npm start &
   ```

2. **Use Load Balancer** (see above)

3. **Shared Cache** (Redis)
   ```env
   REDIS_URL=redis://redis-server:6379
   ```

4. **Database Connection Pooling** (PgBouncer)

### Auto-Scaling (Cloud)

#### AWS Auto Scaling

```json
{
  "AutoScalingGroupName": "service-department-backend",
  "MinSize": 2,
  "MaxSize": 10,
  "DesiredCapacity": 3,
  "TargetTrackingConfigurations": [
    {
      "PredefinedMetricSpecification": {
        "PredefinedMetricType": "ASGAverageCPUUtilization"
      },
      "TargetValue": 70.0
    }
  ]
}
```

#### Kubernetes Horizontal Pod Autoscaler

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

## Database Sharding

### When to Shard

Consider sharding when:
- Database size > 100GB
- Query performance degrades
- Single database becomes bottleneck

### Sharding Strategy

#### 1. Customer-Based Sharding

Shard by customer ID:

```typescript
function getShard(customerId: string): string {
  const hash = hashString(customerId);
  const shardIndex = hash % SHARD_COUNT;
  return `shard_${shardIndex}`;
}

async function getCustomerData(customerId: string) {
  const shard = getShard(customerId);
  const prisma = getPrismaClient(shard);
  return prisma.customer.findUnique({ where: { id: customerId } });
}
```

#### 2. Date-Based Sharding

Shard by date (for time-series data):

```typescript
function getShard(date: Date): string {
  const year = date.getFullYear();
  return `shard_${year}`;
}
```

### Sharding Implementation

```typescript
// config/sharding.ts
export const shards = {
  shard_0: process.env.DATABASE_URL_SHARD_0,
  shard_1: process.env.DATABASE_URL_SHARD_1,
  shard_2: process.env.DATABASE_URL_SHARD_2,
};

export function getShardConnection(shardKey: string): PrismaClient {
  const shard = getShard(shardKey);
  return new PrismaClient({
    datasources: {
      db: {
        url: shards[shard],
      },
    },
  });
}
```

## Microservices Migration

### Current Monolith Structure

```
backend/
├── routes/        # All API routes
├── services/      # Business logic
├── utils/         # Shared utilities
└── middleware/    # Express middleware
```

### Potential Microservices

1. **Customer Service**: Customer management
2. **Job Service**: Job scheduling and management
3. **Invoice Service**: Invoicing and payments
4. **AI Service**: AI agent operations
5. **Notification Service**: Email, SMS, push notifications
6. **Integration Service**: QuickBooks, Plaid, Google

### Migration Strategy

#### Phase 1: Extract Services

1. Identify bounded contexts
2. Extract to separate services
3. Use API Gateway for routing

#### Phase 2: Service Communication

- **Synchronous**: REST APIs
- **Asynchronous**: Message queues (RabbitMQ, Kafka)

#### Phase 3: Data Management

- **Database per Service**: Each service has its own database
- **Event Sourcing**: For data consistency
- **CQRS**: Separate read/write models

### Example Service Extraction

```typescript
// services/customer-service.ts
export class CustomerService {
  async getCustomer(id: string) {
    // Customer-specific logic
  }
}

// services/job-service.ts
export class JobService {
  async createJob(data: any) {
    // Job-specific logic
    // May call CustomerService via API
  }
}
```

## Performance Monitoring

### Key Metrics to Monitor

1. **Response Time**
   - P50, P95, P99 percentiles
   - Average response time
   - Slow endpoint identification

2. **Throughput**
   - Requests per second
   - Database queries per second
   - Cache hit rate

3. **Resource Usage**
   - CPU usage
   - Memory usage
   - Database connections

4. **Error Rates**
   - Error rate by endpoint
   - Database error rate
   - Cache miss rate

### Monitoring Tools

- **Application**: Built-in performance monitor
- **Infrastructure**: Prometheus + Grafana
- **APM**: New Relic, Datadog
- **Logs**: ELK Stack, CloudWatch

## Best Practices

### 1. Start Small, Scale Gradually

- Begin with vertical scaling
- Add caching before horizontal scaling
- Monitor before optimizing

### 2. Measure Before Optimizing

- Use performance monitoring
- Identify bottlenecks
- Optimize based on data

### 3. Cache Aggressively

- Cache frequently accessed data
- Use appropriate TTLs
- Invalidate properly

### 4. Database First

- Optimize queries before scaling
- Add indexes strategically
- Monitor query performance

### 5. Stateless Design

- Keep application stateless
- Use external session storage
- Enable horizontal scaling

## Resources

- [Prisma Performance Guide](https://www.prisma.io/docs/guides/performance-and-optimization)
- [PostgreSQL Performance Tuning](https://www.postgresql.org/docs/current/performance-tips.html)
- [Redis Best Practices](https://redis.io/docs/manual/patterns/)
- [Nginx Load Balancing](https://nginx.org/en/docs/http/load_balancing.html)

