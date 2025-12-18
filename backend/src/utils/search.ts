/**
 * Search and Filtering Utilities
 * 
 * Provides standardized search and filtering functionality
 */

import { Prisma } from '@prisma/client';
import { sanitizeString } from './validation';

export interface SearchParams {
  search?: string;
  searchFields?: string[];
  filters?: Record<string, any>;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Build Prisma where clause with search
 */
export function buildSearchWhere(
  searchParams: SearchParams,
  defaultSearchFields: string[] = ['name']
): Prisma.JsonObject {
  const where: any = {};

  // Add search
  if (searchParams.search) {
    const searchTerm = sanitizeString(searchParams.search, 200);
    const searchFields = searchParams.searchFields || defaultSearchFields;

    if (searchFields.length === 1) {
      where[searchFields[0]] = {
        contains: searchTerm,
        mode: 'insensitive',
      };
    } else {
      where.OR = searchFields.map(field => ({
        [field]: {
          contains: searchTerm,
          mode: 'insensitive',
        },
      }));
    }
  }

  // Add filters
  if (searchParams.filters) {
    Object.entries(searchParams.filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        // Handle boolean strings
        if (value === 'true' || value === 'false') {
          where[key] = value === 'true';
        } else {
          where[key] = value;
        }
      }
    });
  }

  return where;
}

/**
 * Build Prisma orderBy clause
 */
export function buildSortOrder(
  sortBy?: string,
  sortOrder: 'asc' | 'desc' = 'desc',
  defaultSort: string = 'createdAt'
): Prisma.JsonObject {
  const orderBy: any = {};

  if (sortBy) {
    const sanitizedSortBy = sanitizeString(sortBy, 50);
    orderBy[sanitizedSortBy] = sortOrder;
  } else {
    orderBy[defaultSort] = sortOrder;
  }

  return orderBy;
}

/**
 * Parse search parameters from query string
 */
export function parseSearchParams(query: any, defaultSearchFields: string[] = ['name']): SearchParams {
  const searchParams: SearchParams = {};

  if (query.search) {
    searchParams.search = query.search as string;
  }

  if (query.searchFields) {
    searchParams.searchFields = (query.searchFields as string).split(',').map(f => f.trim());
  } else {
    searchParams.searchFields = defaultSearchFields;
  }

  if (query.sortBy) {
    searchParams.sortBy = query.sortBy as string;
  }

  if (query.sortOrder) {
    searchParams.sortOrder = (query.sortOrder as string).toLowerCase() === 'asc' ? 'asc' : 'desc';
  } else {
    searchParams.sortOrder = 'desc';
  }

  // Parse filters (all other query params are considered filters)
  const filterKeys = Object.keys(query).filter(
    key => !['search', 'searchFields', 'sortBy', 'sortOrder', 'page', 'pageSize', 'limit', 'offset'].includes(key)
  );

  if (filterKeys.length > 0) {
    searchParams.filters = {};
    filterKeys.forEach(key => {
      searchParams.filters![key] = query[key];
    });
  }

  return searchParams;
}

