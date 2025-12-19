/**
 * Alerts API Routes
 * Handles inventory alerts, license expiration alerts, and other system alerts
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { validateRequest } from '../middleware/validation';
import { body, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  getLowStockAlerts,
  getPartInventoryLevel,
  sendLowStockAlerts,
} from '../services/inventoryAlertService';
import {
  getLicenseExpirationAlerts,
  getEmployeeLicenseAlerts,
  sendLicenseExpirationAlerts,
} from '../services/licenseAlertService';

const alertsRouter = Router();
const routeLogger = logger.withContext('AlertsRoutes');

// Apply authentication to all routes
alertsRouter.use(requireAuth);

/**
 * GET /api/alerts/inventory
 * Get low stock alerts
 */
alertsRouter.get(
  '/inventory',
  [
    query('thresholdDays').optional().isInt({ min: 1, max: 365 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const thresholdDays = req.query.thresholdDays
      ? parseInt(req.query.thresholdDays as string, 10)
      : 30;

    const alerts = await getLowStockAlerts(thresholdDays);

    routeLogger.info('Low stock alerts retrieved', {
      userId: req.user?.id,
      alertCount: alerts.length,
    });

    return res.json({
      data: alerts,
      meta: {
        count: alerts.length,
        thresholdDays,
      },
    });
  })
);

/**
 * GET /api/alerts/inventory/:partId
 * Get inventory level for a specific part
 */
alertsRouter.get(
  '/inventory/:partId',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { partId } = req.params;

    const level = await getPartInventoryLevel(partId);

    if (!level) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Part inventory level not found',
        },
      });
    }

    return res.json({ data: level });
  })
);

/**
 * POST /api/alerts/inventory/send
 * Manually trigger low stock alerts (admin only)
 */
alertsRouter.post(
  '/inventory/send',
  requireAdmin,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    await sendLowStockAlerts();

    routeLogger.info('Low stock alerts sent manually', {
      userId: req.user?.id,
    });

    return res.json({
      message: 'Low stock alerts sent',
    });
  })
);

/**
 * GET /api/alerts/licenses
 * Get license expiration alerts
 */
alertsRouter.get(
  '/licenses',
  [
    query('warningDays').optional().isInt({ min: 1, max: 365 }),
    query('criticalDays').optional().isInt({ min: 1, max: 365 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const warningDays = req.query.warningDays
      ? parseInt(req.query.warningDays as string, 10)
      : 60;
    const criticalDays = req.query.criticalDays
      ? parseInt(req.query.criticalDays as string, 10)
      : 30;

    const alerts = await getLicenseExpirationAlerts(warningDays, criticalDays);

    routeLogger.info('License expiration alerts retrieved', {
      userId: req.user?.id,
      alertCount: alerts.length,
    });

    return res.json({
      data: alerts,
      meta: {
        count: alerts.length,
        warningDays,
        criticalDays,
      },
    });
  })
);

/**
 * GET /api/alerts/licenses/employee/:employeeId
 * Get license expiration alerts for a specific employee
 */
alertsRouter.get(
  '/licenses/employee/:employeeId',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { employeeId } = req.params;

    // Check if user has permission (admin or own employee ID)
    if (req.user?.role !== 'admin' && req.user?.id !== employeeId) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'You do not have permission to view this employee\'s license alerts',
        },
      });
    }

    const alerts = await getEmployeeLicenseAlerts(employeeId);

    return res.json({
      data: alerts,
      meta: {
        count: alerts.length,
      },
    });
  })
);

/**
 * POST /api/alerts/licenses/send
 * Manually trigger license expiration alerts (admin only)
 */
alertsRouter.post(
  '/licenses/send',
  requireAdmin,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    await sendLicenseExpirationAlerts();

    routeLogger.info('License expiration alerts sent manually', {
      userId: req.user?.id,
    });

    return res.json({
      message: 'License expiration alerts sent',
    });
  })
);

/**
 * GET /api/alerts/summary
 * Get summary of all active alerts
 */
alertsRouter.get(
  '/summary',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const [inventoryAlerts, licenseAlerts] = await Promise.all([
      getLowStockAlerts(30),
      getLicenseExpirationAlerts(60, 30),
    ]);

    const summary = {
      inventory: {
        total: inventoryAlerts.length,
        critical: inventoryAlerts.filter(a => a.alertLevel === 'critical').length,
        low: inventoryAlerts.filter(a => a.alertLevel === 'low').length,
      },
      licenses: {
        total: licenseAlerts.length,
        expired: licenseAlerts.filter(a => a.alertLevel === 'expired').length,
        critical: licenseAlerts.filter(a => a.alertLevel === 'critical').length,
        warning: licenseAlerts.filter(a => a.alertLevel === 'warning').length,
      },
    };

    return res.json({
      data: summary,
    });
  })
);

export default alertsRouter;

