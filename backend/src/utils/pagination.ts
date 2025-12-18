/**
 * Pagination Utilities
 * 
 * Provides standardized pagination for API endpoints
 */

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  limit?: number;
  offset?: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * Parse and validate pagination parameters
 */
export function parsePaginationParams(query: any): {
  skip: number;
  take: number;
  page: number;
  pageSize: number;
} {
  // Support both page/pageSize and limit/offset
  let page = 1;
  let pageSize = DEFAULT_PAGE_SIZE;

  if (query.page !== undefined) {
    page = parseInt(query.page as string, 10);
    if (isNaN(page) || page < 1) {
      page = 1;
    }
  }

  if (query.pageSize !== undefined) {
    pageSize = parseInt(query.pageSize as string, 10);
    if (isNaN(pageSize) || pageSize < 1) {
      pageSize = DEFAULT_PAGE_SIZE;
    }
    if (pageSize > MAX_PAGE_SIZE) {
      pageSize = MAX_PAGE_SIZE;
    }
  } else if (query.limit !== undefined) {
    // Support legacy limit parameter
    pageSize = parseInt(query.limit as string, 10);
    if (isNaN(pageSize) || pageSize < 1) {
      pageSize = DEFAULT_PAGE_SIZE;
    }
    if (pageSize > MAX_PAGE_SIZE) {
      pageSize = MAX_PAGE_SIZE;
    }
  }

  // Support offset parameter (legacy)
  let skip = (page - 1) * pageSize;
  if (query.offset !== undefined) {
    const offset = parseInt(query.offset as string, 10);
    if (!isNaN(offset) && offset >= 0) {
      skip = offset;
      // Calculate page from offset
      page = Math.floor(offset / pageSize) + 1;
    }
  }

  return {
    skip,
    take: pageSize,
    page,
    pageSize,
  };
}

/**
 * Create pagination metadata
 */
export function createPaginationMeta(
  page: number,
  pageSize: number,
  total: number
): PaginationMeta {
  const totalPages = Math.ceil(total / pageSize);

  return {
    page,
    pageSize,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

/**
 * Create paginated response
 */
export function createPaginatedResponse<T>(
  data: T[],
  page: number,
  pageSize: number,
  total: number
): PaginatedResponse<T> {
  return {
    data,
    meta: createPaginationMeta(page, pageSize, total),
  };
}

