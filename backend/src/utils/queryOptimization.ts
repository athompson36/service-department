/**
 * Query Optimization Utilities
 * Tools for optimizing database queries and detecting performance issues
 */

import { PrismaClient } from '@prisma/client';
import { logger } from './logger';

const queryLogger = logger.withContext('QueryOptimization');

export interface QueryAnalysis {
  query: string;
  executionTime: number;
  rowCount?: number;
  indexes?: string[];
  recommendations?: string[];
}

export interface NPlusOneDetection {
  parentQuery: string;
  childQueries: string[];
  count: number;
  severity: 'low' | 'medium' | 'high';
}

/**
 * Analyze query performance
 */
export async function analyzeQuery(
  prisma: PrismaClient,
  query: string,
  params?: any[]
): Promise<QueryAnalysis> {
  const startTime = Date.now();
  const recommendations: string[] = [];

  try {
    // Execute query with timing
    const result = await prisma.$queryRawUnsafe(query, ...(params || []));
    const executionTime = Date.now() - startTime;

    const analysis: QueryAnalysis = {
      query,
      executionTime,
      rowCount: Array.isArray(result) ? result.length : undefined,
      recommendations,
    };

    // Performance recommendations
    if (executionTime > 1000) {
      recommendations.push('Query execution time exceeds 1 second - consider adding indexes');
    }

    if (executionTime > 5000) {
      recommendations.push('Query execution time exceeds 5 seconds - urgent optimization needed');
    }

    // Check for missing WHERE clause on large tables
    if (!query.toLowerCase().includes('where') && executionTime > 500) {
      recommendations.push('Query without WHERE clause may scan entire table - add filters');
    }

    // Check for missing LIMIT on large result sets
    if (!query.toLowerCase().includes('limit') && executionTime > 500) {
      recommendations.push('Query without LIMIT may return large result set - add pagination');
    }

    analysis.recommendations = recommendations;

    return analysis;
  } catch (error) {
    queryLogger.error('Error analyzing query', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

/**
 * Detect N+1 query problems
 * This is a simplified detection - in production, use a query logger
 */
export function detectNPlusOne(
  parentQuery: string,
  childQueries: string[]
): NPlusOneDetection | null {
  if (childQueries.length === 0) {
    return null;
  }

  // Simple heuristic: if we have many similar queries after a parent query
  const similarQueries = childQueries.filter((q, i, arr) => {
    // Check if query pattern is similar (same table, similar WHERE clause)
    const pattern = extractQueryPattern(q);
    return arr.filter(other => extractQueryPattern(other) === pattern).length > 1;
  });

  if (similarQueries.length < 2) {
    return null;
  }

  const severity: 'low' | 'medium' | 'high' = 
    similarQueries.length < 5 ? 'low' :
    similarQueries.length < 20 ? 'medium' : 'high';

  return {
    parentQuery,
    childQueries: similarQueries,
    count: similarQueries.length,
    severity,
  };
}

/**
 * Extract query pattern for comparison
 */
function extractQueryPattern(query: string): string {
  // Extract table name and WHERE conditions
  const tableMatch = query.match(/FROM\s+(\w+)/i);
  const whereMatch = query.match(/WHERE\s+(.+?)(?:\s+ORDER|\s+LIMIT|$)/i);
  
  return `${tableMatch?.[1] || 'unknown'}:${whereMatch?.[1] || 'no-where'}`;
}

/**
 * Suggest indexes based on query patterns
 */
export function suggestIndexes(queries: string[]): Array<{ table: string; columns: string[]; reason: string }> {
  const suggestions: Array<{ table: string; columns: string[]; reason: string }> = [];
  const tablePatterns = new Map<string, Set<string>>();

  for (const query of queries) {
    // Extract WHERE conditions
    const whereMatch = query.match(/WHERE\s+(.+?)(?:\s+ORDER|\s+LIMIT|$)/i);
    if (!whereMatch) continue;

    const conditions = whereMatch[1];
    const tableMatch = query.match(/FROM\s+(\w+)/i);
    if (!tableMatch) continue;

    const table = tableMatch[1];
    const columns = extractColumnsFromWhere(conditions);

    if (!tablePatterns.has(table)) {
      tablePatterns.set(table, new Set());
    }

    columns.forEach(col => tablePatterns.get(table)!.add(col));
  }

  // Generate suggestions
  for (const [table, columns] of tablePatterns.entries()) {
    if (columns.size > 0) {
      suggestions.push({
        table,
        columns: Array.from(columns),
        reason: `Frequently queried columns in WHERE clauses`,
      });
    }
  }

  return suggestions;
}

/**
 * Extract column names from WHERE clause
 */
function extractColumnsFromWhere(whereClause: string): string[] {
  const columns: string[] = [];
  
  // Match column names (simple pattern)
  const columnPattern = /(\w+)\s*[=<>!]/g;
  let match;
  
  while ((match = columnPattern.exec(whereClause)) !== null) {
    const column = match[1];
    if (!['and', 'or', 'not', 'in', 'like', 'between'].includes(column.toLowerCase())) {
      columns.push(column);
    }
  }

  return columns;
}

/**
 * Optimize Prisma query with includes
 * Prevents N+1 by using proper includes
 */
export function optimizeIncludes(include: Record<string, any>): Record<string, any> {
  // This is a placeholder - in practice, you'd analyze the include structure
  // and suggest optimizations like:
  // - Using select instead of include when you only need specific fields
  // - Batching related queries
  // - Using Prisma's data loader pattern
  
  return include;
}

/**
 * Check if query should use pagination
 */
export function shouldPaginate(query: string, estimatedRows?: number): boolean {
  // If query already has LIMIT, it's paginated
  if (query.toLowerCase().includes('limit')) {
    return false;
  }

  // If we have an estimate and it's large, recommend pagination
  if (estimatedRows && estimatedRows > 100) {
    return true;
  }

  // If query doesn't have WHERE clause, definitely paginate
  if (!query.toLowerCase().includes('where')) {
    return true;
  }

  return false;
}

/**
 * Generate optimized query with pagination
 */
export function addPagination(query: string, page: number = 1, pageSize: number = 50): string {
  if (query.toLowerCase().includes('limit')) {
    return query; // Already has pagination
  }

  const offset = (page - 1) * pageSize;
  return `${query} LIMIT ${pageSize} OFFSET ${offset}`;
}

/**
 * Explain query plan (PostgreSQL)
 */
export async function explainQuery(
  prisma: PrismaClient,
  query: string
): Promise<any> {
  try {
    const explainQuery = `EXPLAIN ANALYZE ${query}`;
    const result = await prisma.$queryRawUnsafe(explainQuery);
    return result;
  } catch (error) {
    queryLogger.error('Error explaining query', error instanceof Error ? error : new Error(String(error)));
    throw error;
  }
}

