# Database Tools Guide

This guide covers data migration and performance monitoring tools for the database.

## Table of Contents

- [Data Migration Tool](#data-migration-tool)
- [Database Performance Monitor](#database-performance-monitor)
- [Usage Examples](#usage-examples)

## Data Migration Tool

The data migration tool provides a generic way to migrate data between environments or formats.

### Features

- ✅ Export/import data (JSON, CSV)
- ✅ Field mapping between source and target
- ✅ Batch processing for large datasets
- ✅ Transform functions for data conversion
- ✅ Dry-run mode for testing

### Basic Usage

```typescript
import { migrateData } from '../scripts/data-migration-tool';

const config = {
  source: {
    type: 'database',
    connectionString: 'postgresql://source...',
  },
  target: {
    type: 'database',
    connectionString: 'postgresql://target...',
  },
  mappings: [
    {
      sourceTable: 'customers',
      targetTable: 'customers',
      fieldMappings: {
        id: 'id',
        name: 'name',
        email: 'email',
      },
    },
  ],
  batchSize: 100,
  dryRun: false,
};

const result = await migrateData(config);
console.log(`Processed: ${result.recordsProcessed}`);
```

### Field Mapping

Map fields between source and target:

```typescript
{
  sourceTable: 'jobs',
  targetTable: 'jobs',
  fieldMappings: {
    job_number: 'jobNumber',
    customer_id: 'customerId',
    status: 'status',
  },
}
```

### Transform Functions

Transform data during migration:

```typescript
{
  sourceTable: 'invoices',
  targetTable: 'invoices',
  fieldMappings: {
    amount: 'amount',
    date: 'createdAt',
  },
  transform: (record) => ({
    ...record,
    amount: parseFloat(record.amount),
    createdAt: new Date(record.date),
  }),
}
```

### Export Data

Export data to file:

```typescript
import { exportData } from '../scripts/data-migration-tool';

await exportData(
  ['customers', 'jobs', 'quotes'],
  './backup.json',
  'json'
);
```

## Database Performance Monitor

The performance monitor collects database metrics and generates reports.

### Features

- ✅ Table statistics (row counts, sizes)
- ✅ Index usage tracking
- ✅ Slow query detection
- ✅ Connection pool monitoring
- ✅ Performance recommendations

### Basic Usage

```typescript
import { collectMetrics, generateReport } from '../scripts/database-performance-monitor';

// Collect metrics
const metrics = await collectMetrics();
console.log('Tables:', metrics.tableStats.length);
console.log('Indexes:', metrics.indexUsage.length);

// Generate report
const report = await generateReport('./performance-report.json');
```

### Metrics Collected

1. **Table Statistics**
   - Row counts
   - Table sizes
   - Index counts

2. **Index Usage**
   - Index names
   - Usage frequency
   - Index sizes

3. **Connection Pool**
   - Active connections
   - Idle connections
   - Total connections

4. **Slow Queries**
   - Query text
   - Duration
   - Timestamp

### Performance Recommendations

The monitor automatically generates recommendations:

- **Unused Indexes**: Suggests removing indexes that are never used
- **Missing Indexes**: Identifies large tables without indexes
- **Slow Queries**: Flags queries that need optimization

### Running from Command Line

```bash
# Collect metrics
npx ts-node scripts/database-performance-monitor.ts

# Generate report
npx ts-node scripts/database-performance-monitor.ts --report ./report.json
```

## Usage Examples

### Example 1: Migrate Data Between Environments

```typescript
import { migrateData } from '../scripts/data-migration-tool';

// Migrate from staging to production
const result = await migrateData({
  source: {
    type: 'database',
    connectionString: process.env.STAGING_DATABASE_URL,
  },
  target: {
    type: 'database',
    connectionString: process.env.PRODUCTION_DATABASE_URL,
  },
  mappings: [
    {
      sourceTable: 'customers',
      targetTable: 'customers',
      fieldMappings: {
        id: 'id',
        name: 'name',
        email: 'email',
        phone: 'phone',
      },
    },
  ],
  batchSize: 50,
  dryRun: true, // Test first
});

if (result.success) {
  // Run again without dry-run
  await migrateData({ ...config, dryRun: false });
}
```

### Example 2: Export Data for Backup

```typescript
import { exportData } from '../scripts/data-migration-tool';

// Export all critical tables
await exportData(
  [
    'customers',
    'jobs',
    'quotes',
    'invoices',
    'payments',
  ],
  `./backups/backup_${Date.now()}.json`,
  'json'
);
```

### Example 3: Monitor Database Performance

```typescript
import { collectMetrics, generateReport } from '../scripts/database-performance-monitor';

// Run daily performance check
async function dailyPerformanceCheck() {
  const metrics = await collectMetrics();
  
  // Check for issues
  if (metrics.slowQueries.length > 10) {
    console.warn('Too many slow queries detected!');
  }
  
  const unusedIndexes = metrics.indexUsage.filter(i => i.usage === 0);
  if (unusedIndexes.length > 0) {
    console.warn(`Unused indexes: ${unusedIndexes.map(i => i.index).join(', ')}`);
  }
  
  // Generate report
  await generateReport(`./reports/performance_${Date.now()}.json`);
}

// Run daily
setInterval(dailyPerformanceCheck, 24 * 60 * 60 * 1000);
```

## Best Practices

1. **Always test migrations** - Use `dryRun: true` first
2. **Backup before migration** - Export data before migrating
3. **Monitor performance regularly** - Run performance checks weekly
4. **Review recommendations** - Act on performance recommendations
5. **Batch large migrations** - Use appropriate `batchSize` for large datasets
6. **Transform carefully** - Test transform functions thoroughly

## Troubleshooting

### Migration Fails

- Check field mappings match source/target schemas
- Verify connection strings are correct
- Review error messages for specific record issues
- Try smaller `batchSize` for large datasets

### Performance Monitor Errors

- Ensure database user has read permissions
- Check PostgreSQL version compatibility
- Verify connection to database is active

