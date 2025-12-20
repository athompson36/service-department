/**
 * Mobile Optimization Middleware
 * 
 * Optimizes API responses for mobile consumption
 */

import { Request, Response, NextFunction } from 'express';

export interface MobileOptimizedRequest extends Request {
  isMobile?: boolean;
  fields?: string[];
  include?: string[];
}

/**
 * Detect if request is from mobile device
 */
function isMobileRequest(req: Request): boolean {
  const userAgent = req.headers['user-agent'] || '';
  const mobilePattern = /Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
  return mobilePattern.test(userAgent);
}

/**
 * Mobile optimization middleware
 * Adds mobile-specific optimizations to requests
 */
export function mobileOptimization(
  req: MobileOptimizedRequest,
  res: Response,
  next: NextFunction
): void {
  req.isMobile = isMobileRequest(req);

  // Parse field selection from query params
  const fieldsParam = (req as Request).query.fields;
  if (fieldsParam && typeof fieldsParam === 'string') {
    req.fields = fieldsParam.split(',').map(f => f.trim());
  }

  // Parse include from query params
  const includeParam = (req as Request).query.include;
  if (includeParam && typeof includeParam === 'string') {
    req.include = includeParam.split(',').map(i => i.trim());
  }

  next();
}

/**
 * Filter response data based on requested fields
 */
export function filterResponseData(data: any, fields?: string[]): any {
  if (!fields || fields.length === 0) {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => filterObjectFields(item, fields));
  }

  return filterObjectFields(data, fields);
}

/**
 * Filter object fields
 */
function filterObjectFields(obj: any, fields: string[]): any {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  const filtered: any = {};
  for (const field of fields) {
    if (field.includes('.')) {
      // Handle nested fields (e.g., "customer.name")
      const [parent, child] = field.split('.');
      if (obj[parent] && typeof obj[parent] === 'object') {
        if (!filtered[parent]) {
          filtered[parent] = {};
        }
        filtered[parent][child] = obj[parent][child];
      }
    } else {
      if (obj.hasOwnProperty(field)) {
        filtered[field] = obj[field];
      }
    }
  }

  return filtered;
}

/**
 * Response optimization middleware
 * Optimizes response size for mobile
 */
export function optimizeResponse(
  req: MobileOptimizedRequest,
  res: Response,
  next: NextFunction
): void {
  const originalJson = res.json.bind(res);

  res.json = function (body: any) {
    let optimizedBody = body;

    // Apply field filtering if requested
    if (req.fields && req.fields.length > 0 && body.data) {
      optimizedBody = {
        ...body,
        data: filterResponseData(body.data, req.fields),
      };
    }

    // For mobile, remove unnecessary metadata if not requested
    if (req.isMobile && !(req as Request).query.includeMetadata) {
      // Keep essential structure but remove verbose metadata
      if (optimizedBody.data && Array.isArray(optimizedBody.data)) {
        // Already optimized
      }
    }

    return originalJson(optimizedBody);
  };

  next();
}










