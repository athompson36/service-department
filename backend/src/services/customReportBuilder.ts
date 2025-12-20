/**
 * Custom Report Builder Service
 * Allows users to create custom reports with flexible data selection, filters, and visualizations
 */

import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';
import prisma from '../lib/prisma';

const log = logger.withContext('CustomReportBuilder');

/**
 * Report field definition
 */
export interface ReportField {
  id: string;
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'currency';
  source: string; // Model name (e.g., 'Invoice', 'Job', 'Customer')
  path: string; // Field path (e.g., 'total', 'customer.name')
  aggregatable?: boolean; // Can be aggregated (sum, avg, count, etc.)
  groupable?: boolean; // Can be used for grouping
  filterable?: boolean; // Can be used for filtering
}

/**
 * Report filter
 */
export interface ReportFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'in' | 'between' | 'is_null' | 'is_not_null';
  value: any;
}

/**
 * Report aggregation
 */
export interface ReportAggregation {
  field: string;
  function: 'sum' | 'avg' | 'count' | 'min' | 'max';
  alias?: string;
}

/**
 * Report grouping
 */
export interface ReportGrouping {
  field: string;
  order?: 'asc' | 'desc';
}

/**
 * Custom report definition
 */
export interface CustomReportDefinition {
  id?: string;
  name: string;
  description?: string;
  dataSource: string; // Primary model (e.g., 'Invoice', 'Job')
  fields: string[]; // Field IDs to include
  filters?: ReportFilter[];
  groupings?: ReportGrouping[];
  aggregations?: ReportAggregation[];
  sortBy?: { field: string; order: 'asc' | 'desc' };
  limit?: number;
  includeRelations?: string[]; // Related models to include
}

/**
 * Available report fields
 */
export const AVAILABLE_FIELDS: ReportField[] = [
  // Invoice fields
  { id: 'invoice.id', name: 'Invoice ID', type: 'string', source: 'Invoice', path: 'id' },
  { id: 'invoice.number', name: 'Invoice Number', type: 'string', source: 'Invoice', path: 'invoiceNumber', filterable: true, groupable: true },
  { id: 'invoice.total', name: 'Invoice Total', type: 'currency', source: 'Invoice', path: 'total', aggregatable: true, filterable: true },
  { id: 'invoice.subtotal', name: 'Subtotal', type: 'currency', source: 'Invoice', path: 'subtotal', aggregatable: true },
  { id: 'invoice.tax', name: 'Tax', type: 'currency', source: 'Invoice', path: 'tax', aggregatable: true },
  { id: 'invoice.status', name: 'Status', type: 'string', source: 'Invoice', path: 'status', filterable: true, groupable: true },
  { id: 'invoice.createdAt', name: 'Created Date', type: 'date', source: 'Invoice', path: 'createdAt', filterable: true, groupable: true },
  { id: 'invoice.dueDate', name: 'Due Date', type: 'date', source: 'Invoice', path: 'dueDate', filterable: true },
  { id: 'invoice.paidAt', name: 'Paid Date', type: 'date', source: 'Invoice', path: 'paidAt', filterable: true },
  
  // Job fields
  { id: 'job.id', name: 'Job ID', type: 'string', source: 'Job', path: 'id' },
  { id: 'job.jobNumber', name: 'Job Number', type: 'string', source: 'Job', path: 'jobNumber', filterable: true, groupable: true },
  { id: 'job.status', name: 'Job Status', type: 'string', source: 'Job', path: 'status', filterable: true, groupable: true },
  { id: 'job.createdAt', name: 'Job Created Date', type: 'date', source: 'Job', path: 'createdAt', filterable: true, groupable: true },
  { id: 'job.scheduledFor', name: 'Scheduled Date', type: 'date', source: 'Job', path: 'scheduledFor', filterable: true },
  
  // Customer fields
  { id: 'customer.id', name: 'Customer ID', type: 'string', source: 'Customer', path: 'id' },
  { id: 'customer.name', name: 'Customer Name', type: 'string', source: 'Customer', path: 'name', filterable: true, groupable: true },
  { id: 'customer.email', name: 'Customer Email', type: 'string', source: 'Customer', path: 'primaryEmail', filterable: true },
  { id: 'customer.phone', name: 'Customer Phone', type: 'string', source: 'Customer', path: 'phone', filterable: true },
  
  // Quote fields
  { id: 'quote.id', name: 'Quote ID', type: 'string', source: 'Quote', path: 'id' },
  { id: 'quote.quoteNumber', name: 'Quote Number', type: 'string', source: 'Quote', path: 'quoteNumber', filterable: true, groupable: true },
  { id: 'quote.total', name: 'Quote Total', type: 'currency', source: 'Quote', path: 'total', aggregatable: true, filterable: true },
  { id: 'quote.status', name: 'Quote Status', type: 'string', source: 'Quote', path: 'status', filterable: true, groupable: true },
  { id: 'quote.createdAt', name: 'Quote Created Date', type: 'date', source: 'Quote', path: 'createdAt', filterable: true, groupable: true },
  
  // Employee fields
  { id: 'employee.id', name: 'Employee ID', type: 'string', source: 'User', path: 'id' },
  { id: 'employee.name', name: 'Employee Name', type: 'string', source: 'User', path: 'name', filterable: true, groupable: true },
  { id: 'employee.email', name: 'Employee Email', type: 'string', source: 'User', path: 'email', filterable: true },
];

/**
 * Custom Report Builder Service
 */
export class CustomReportBuilder {
  /**
   * Get available fields for a data source
   */
  getAvailableFields(dataSource?: string): ReportField[] {
    if (dataSource) {
      return AVAILABLE_FIELDS.filter(field => field.source === dataSource);
    }
    return AVAILABLE_FIELDS;
  }

  /**
   * Get available data sources
   */
  getAvailableDataSources(): string[] {
    return Array.from(new Set(AVAILABLE_FIELDS.map(f => f.source)));
  }

  /**
   * Build Prisma query from report definition
   */
  private buildPrismaQuery(definition: CustomReportDefinition): any {
    const { dataSource, filters, includeRelations, sortBy, limit } = definition;

    // Build where clause from filters
    const where: any = {};
    if (filters && filters.length > 0) {
      filters.forEach(filter => {
        const fieldParts = filter.field.split('.');
        const fieldName = fieldParts[fieldParts.length - 1];
        
        switch (filter.operator) {
          case 'equals':
            where[fieldName] = filter.value;
            break;
          case 'not_equals':
            where[fieldName] = { not: filter.value };
            break;
          case 'greater_than':
            where[fieldName] = { gt: filter.value };
            break;
          case 'less_than':
            where[fieldName] = { lt: filter.value };
            break;
          case 'contains':
            where[fieldName] = { contains: filter.value, mode: 'insensitive' };
            break;
          case 'in':
            where[fieldName] = { in: filter.value };
            break;
          case 'between':
            where[fieldName] = { gte: filter.value[0], lte: filter.value[1] };
            break;
          case 'is_null':
            where[fieldName] = null;
            break;
          case 'is_not_null':
            where[fieldName] = { not: null };
            break;
        }
      });
    }

    // Build include clause
    const include: any = {};
    if (includeRelations) {
      includeRelations.forEach(relation => {
        include[relation] = true;
      });
    }

    // Build orderBy clause
    const orderBy: any = {};
    if (sortBy) {
      orderBy[sortBy.field] = sortBy.order || 'asc';
    }

    return {
      where: Object.keys(where).length > 0 ? where : undefined,
      include: Object.keys(include).length > 0 ? include : undefined,
      orderBy: Object.keys(orderBy).length > 0 ? orderBy : undefined,
      take: limit,
    };
  }

  /**
   * Execute custom report
   */
  async executeReport(definition: CustomReportDefinition): Promise<{
    data: any[];
    summary?: {
      totalRecords: number;
      aggregations?: Record<string, number>;
    };
  }> {
    try {
      const { dataSource, fields, aggregations, groupings } = definition;
      const query = this.buildPrismaQuery(definition);

      // Execute query
      const model = (prisma as any)[dataSource.toLowerCase()];
      if (!model) {
        throw new Error(`Data source ${dataSource} not found`);
      }

      let results = await model.findMany(query);

      // Apply field selection
      if (fields && fields.length > 0) {
        results = results.map((record: any) => {
          const selected: any = {};
          fields.forEach(fieldId => {
            const field = AVAILABLE_FIELDS.find(f => f.id === fieldId);
            if (field) {
              const pathParts = field.path.split('.');
              let value = record;
              for (const part of pathParts) {
                value = value?.[part];
              }
              selected[field.name] = value;
            }
          });
          return selected;
        });
      }

      // Apply groupings
      if (groupings && groupings.length > 0) {
        const grouped: Record<string, any[]> = {};
        results.forEach((record: any) => {
          const groupKey = groupings.map(g => {
            const field = AVAILABLE_FIELDS.find(f => f.id === g.field);
            if (field) {
              const pathParts = field.path.split('.');
              let value = record;
              for (const part of pathParts) {
                value = value?.[part];
              }
              return String(value);
            }
            return '';
          }).join('|');
          
          if (!grouped[groupKey]) {
            grouped[groupKey] = [];
          }
          grouped[groupKey].push(record);
        });

        // Convert grouped data to array
        results = Object.entries(grouped).map(([key, records]) => ({
          group: key,
          count: records.length,
          records,
        }));
      }

      // Apply aggregations
      const aggregationResults: Record<string, number> = {};
      if (aggregations && aggregations.length > 0) {
        aggregations.forEach(agg => {
          const field = AVAILABLE_FIELDS.find(f => f.id === agg.field);
          if (field && field.aggregatable) {
            const pathParts = field.path.split('.');
            const values = results.map((record: any) => {
              let value = record;
              for (const part of pathParts) {
                value = value?.[part];
              }
              return parseFloat(value) || 0;
            });

            let result = 0;
            switch (agg.function) {
              case 'sum':
                result = values.reduce((sum: any, val: any) => sum + val, 0);
                break;
              case 'avg':
                result = values.length > 0 ? values.reduce((sum: any, val: any) => sum + val, 0) / values.length : 0;
                break;
              case 'count':
                result = values.length;
                break;
              case 'min':
                result = Math.min(...values);
                break;
              case 'max':
                result = Math.max(...values);
                break;
            }

            aggregationResults[agg.alias || `${agg.field}_${agg.function}`] = result;
          }
        });
      }

      return {
        data: results,
        summary: {
          totalRecords: results.length,
          aggregations: Object.keys(aggregationResults).length > 0 ? aggregationResults : undefined,
        },
      };
    } catch (error) {
      log.error('Error executing custom report', error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  /**
   * Validate report definition
   */
  validateReportDefinition(definition: CustomReportDefinition): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!definition.name) {
      errors.push('Report name is required');
    }

    if (!definition.dataSource) {
      errors.push('Data source is required');
    }

    if (!definition.fields || definition.fields.length === 0) {
      errors.push('At least one field must be selected');
    }

    // Validate fields exist
    if (definition.fields) {
      definition.fields.forEach(fieldId => {
        const field = AVAILABLE_FIELDS.find(f => f.id === fieldId);
        if (!field) {
          errors.push(`Field ${fieldId} not found`);
        } else if (field.source !== definition.dataSource && !definition.includeRelations?.includes(field.source)) {
          errors.push(`Field ${fieldId} belongs to ${field.source}, not ${definition.dataSource}`);
        }
      });
    }

    // Validate filters
    if (definition.filters) {
      definition.filters.forEach((filter, index) => {
        const field = AVAILABLE_FIELDS.find(f => f.id === filter.field);
        if (!field) {
          errors.push(`Filter ${index + 1}: Field ${filter.field} not found`);
        } else if (!field.filterable) {
          errors.push(`Filter ${index + 1}: Field ${filter.field} is not filterable`);
        }
      });
    }

    // Validate aggregations
    if (definition.aggregations) {
      definition.aggregations.forEach((agg, index) => {
        const field = AVAILABLE_FIELDS.find(f => f.id === agg.field);
        if (!field) {
          errors.push(`Aggregation ${index + 1}: Field ${agg.field} not found`);
        } else if (!field.aggregatable) {
          errors.push(`Aggregation ${index + 1}: Field ${agg.field} is not aggregatable`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

// Export singleton instance
export const customReportBuilder = new CustomReportBuilder();
export default customReportBuilder;

