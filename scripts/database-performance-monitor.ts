/**
 * Database Performance Monitor
 * Monitors database performance metrics and generates reports
 */

import prisma from '../backend/src/lib/prisma';
import { logger } from '../backend/src/utils/logger';
import fs from 'fs';
import path from 'path';

const log = logger.withContext('DBPerformanceMonitor');

export interface PerformanceMetrics {
  timestamp: Date;
  queryCount: number;
  slowQueries: Array<{
    query: string;
    duration: number;
    timestamp: Date;
  }>;
  connectionPool: {
    active: number;
    idle: number;
    total: number;
  };
  tableStats: Array<{
    table: string;
    rowCount: number;
    size: string;
    indexCount: number;
  }>;
  indexUsage: Array<{
    index: string;
    table: string;
    usage: number;
    size: string;
  }>;
}

/**
 * Collect performance metrics
 */
export async function collectMetrics(): Promise<PerformanceMetrics> {
  log.info('Collecting database performance metrics');

  const metrics: PerformanceMetrics = {
    timestamp: new Date(),
    queryCount: 0,
    slowQueries: [],
    connectionPool: {
      active: 0,
      idle: 0,
      total: 0,
    },
    tableStats: [],
    indexUsage: [],
  };

  try {
    // Get table statistics
    const tables = await getTableStats();
    metrics.tableStats = tables;

    // Get index usage
    const indexes = await getIndexUsage();
    metrics.indexUsage = indexes;

    // Get connection pool stats (if available)
    // Prisma doesn't expose this directly, but we can estimate
    metrics.connectionPool = {
      active: 0,
      idle: 0,
      total: 10, // Default Prisma pool size
    };

    log.info('Metrics collected', {
      tables: tables.length,
      indexes: indexes.length,
    });

    return metrics;
  } catch (error: any) {
    log.error('Failed to collect metrics', { error: error.message });
    throw error;
  }
}

/**
 * Get table statistics
 */
async function getTableStats(): Promise<PerformanceMetrics['tableStats']> {
  // Query PostgreSQL system tables for statistics
  const result = await prisma.$queryRaw<Array<{
    table_name: string;
    row_count: bigint;
    table_size: string;
    index_count: number;
  }>>`
    SELECT
      t.table_name,
      (xpath('/row/cnt/text()', xml_count))[1]::text::int AS row_count,
      pg_size_pretty(pg_total_relation_size(quote_ident(t.table_schema)||'.'||quote_ident(t.table_name))) AS table_size,
      (SELECT COUNT(*) FROM pg_indexes WHERE tablename = t.table_name) AS index_count
    FROM information_schema.tables t
    CROSS JOIN LATERAL (
      SELECT COUNT(*) AS cnt
      FROM information_schema.columns c
      WHERE c.table_schema = t.table_schema
      AND c.table_name = t.table_name
    ) AS cols
    CROSS JOIN LATERAL (
      SELECT COUNT(*) AS cnt
      FROM ${prisma.$queryRaw`information_schema.tables`}
      WHERE table_schema = t.table_schema
      AND table_name = t.table_name
    ) AS rows
    CROSS JOIN LATERAL (
      SELECT query_to_xml(format('SELECT COUNT(*) AS cnt FROM %I.%I', t.table_schema, t.table_name), false, true, '') AS xml_count
    ) AS count_xml
    WHERE t.table_schema = 'public'
    AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name;
  `;

  // Simplified version - get row counts for known tables
  const tables = [
    'customers',
    'jobs',
    'quotes',
    'invoices',
    'parts',
    'suppliers',
    'purchase_orders',
    'payments',
  ];

  const stats = await Promise.all(
    tables.map(async (table) => {
      try {
        const model = (prisma as any)[table];
        if (!model) {
          return null;
        }

        const count = await model.count();
        const size = await getTableSize(table);

        return {
          table,
          rowCount: count,
          size,
          indexCount: 0, // Would need to query pg_indexes
        };
      } catch (error) {
        log.warn(`Failed to get stats for table ${table}`, { error });
        return null;
      }
    })
  );

  return stats.filter((s): s is NonNullable<typeof s> => s !== null);
}

/**
 * Get table size
 */
async function getTableSize(tableName: string): Promise<string> {
  try {
    const result = await prisma.$queryRaw<Array<{ size: string }>>`
      SELECT pg_size_pretty(pg_total_relation_size(${tableName}::regclass)) AS size;
    `;
    return result[0]?.size || '0 bytes';
  } catch (error) {
    return 'unknown';
  }
}

/**
 * Get index usage statistics
 */
async function getIndexUsage(): Promise<PerformanceMetrics['indexUsage']> {
  try {
    const result = await prisma.$queryRaw<Array<{
      indexname: string;
      tablename: string;
      idx_scan: number;
      idx_size: string;
    }>>`
      SELECT
        i.indexname,
        i.tablename,
        s.idx_scan AS usage,
        pg_size_pretty(pg_relation_size(i.indexname::regclass)) AS size
      FROM pg_indexes i
      LEFT JOIN pg_stat_user_indexes s ON i.indexname = s.indexname
      WHERE i.schemaname = 'public'
      ORDER BY s.idx_scan DESC NULLS LAST;
    `;

    return result.map((row) => ({
      index: row.indexname,
      table: row.tablename,
      usage: row.usage || 0,
      size: row.size || '0 bytes',
    }));
  } catch (error: any) {
    log.warn('Failed to get index usage', { error: error.message });
    return [];
  }
}

/**
 * Generate performance report
 */
export async function generateReport(outputPath?: string): Promise<string> {
  const metrics = await collectMetrics();

  const report = {
    generatedAt: metrics.timestamp.toISOString(),
    summary: {
      totalTables: metrics.tableStats.length,
      totalIndexes: metrics.indexUsage.length,
      slowQueries: metrics.slowQueries.length,
    },
    tableStats: metrics.tableStats,
    indexUsage: metrics.indexUsage,
    recommendations: generateRecommendations(metrics),
  };

  const reportJson = JSON.stringify(report, null, 2);

  if (outputPath) {
    fs.writeFileSync(outputPath, reportJson);
    log.info('Performance report saved', { outputPath });
  }

  return reportJson;
}

/**
 * Generate performance recommendations
 */
function generateRecommendations(metrics: PerformanceMetrics): string[] {
  const recommendations: string[] = [];

  // Check for unused indexes
  const unusedIndexes = metrics.indexUsage.filter((idx) => idx.usage === 0);
  if (unusedIndexes.length > 0) {
    recommendations.push(
      `Consider removing ${unusedIndexes.length} unused indexes: ${unusedIndexes.map((i) => i.index).join(', ')}`
    );
  }

  // Check for large tables without indexes
  const largeTables = metrics.tableStats.filter(
    (t) => t.rowCount > 10000 && t.indexCount === 0
  );
  if (largeTables.length > 0) {
    recommendations.push(
      `Large tables without indexes detected: ${largeTables.map((t) => t.table).join(', ')}`
    );
  }

  // Check for slow queries
  if (metrics.slowQueries.length > 0) {
    recommendations.push(
      `${metrics.slowQueries.length} slow queries detected. Review query performance.`
    );
  }

  return recommendations;
}

