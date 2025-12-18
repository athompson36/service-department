/**
 * Authorization Middleware
 * 
 * Handles role-based access control (RBAC)
 */

import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth';

/**
 * Require admin role
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required. Only administrators can perform this action.',
      },
    });
    return;
  }

  next();
}

/**
 * Require staff or admin role (default - allows all authenticated users)
 */
export function requireStaff(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
    return;
  }

  if (req.user.role !== 'admin' && req.user.role !== 'staff') {
    res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Staff or admin access required',
      },
    });
    return;
  }

  next();
}

/**
 * Optional - attach user info if available, but don't require it
 */
export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  // User info is already attached by authenticateApiKey if available
  next();
}










