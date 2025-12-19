/**
 * Enhanced Compliance API Routes
 * Handles compliance checklist automation, reporting, alerts, and history
 */

import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/requireAdmin';
import { validateRequest } from '../middleware/validation';
import { body, param, query } from 'express-validator';
import { handleRequest } from '../utils/requestHandler';
import { logger } from '../utils/logger';
import {
  createComplianceChecklist,
  getJobComplianceChecklist,
  updateComplianceChecklistItem,
  isComplianceChecklistComplete,
  getComplianceChecklistTemplates,
  autoCreateComplianceChecklist,
} from '../services/complianceAutomationService';
import {
  generateComplianceReport,
  getComplianceStatusByType,
} from '../services/complianceReportingService';
import {
  getComplianceAlerts,
  sendComplianceAlerts,
} from '../services/complianceAlertsService';
import {
  getComplianceHistory,
  getAllComplianceHistory,
} from '../services/complianceHistoryService';

const complianceEnhancedRouter = Router();
const routeLogger = logger.withContext('ComplianceEnhancedRoutes');

// Apply authentication to all routes
complianceEnhancedRouter.use(requireAuth);

/**
 * GET /api/compliance-enhanced/checklist-templates
 * Get available compliance checklist templates
 */
complianceEnhancedRouter.get(
  '/checklist-templates',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const templates = getComplianceChecklistTemplates();

    return res.json({
      data: templates,
    });
  })
);

/**
 * POST /api/compliance-enhanced/job/:jobId/checklist
 * Create compliance checklist for a job
 */
complianceEnhancedRouter.post(
  '/job/:jobId/checklist',
  [
    param('jobId').isString().notEmpty(),
    body('templateId').isString().notEmpty(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;
    const { templateId } = req.body;

    const checklist = await createComplianceChecklist(jobId, templateId);

    routeLogger.info('Compliance checklist created', {
      userId: req.user?.id,
      jobId,
      templateId,
    });

    return res.status(201).json({
      data: checklist,
      message: 'Compliance checklist created successfully',
    });
  })
);

/**
 * POST /api/compliance-enhanced/job/:jobId/checklist/auto
 * Auto-create compliance checklist for a job
 */
complianceEnhancedRouter.post(
  '/job/:jobId/checklist/auto',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const checklist = await autoCreateComplianceChecklist(jobId);

    return res.status(201).json({
      data: checklist,
      message: 'Compliance checklist auto-created successfully',
    });
  })
);

/**
 * GET /api/compliance-enhanced/job/:jobId/checklist
 * Get compliance checklist for a job
 */
complianceEnhancedRouter.get(
  '/job/:jobId/checklist',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const checklist = await getJobComplianceChecklist(jobId);

    return res.json({
      data: checklist,
    });
  })
);

/**
 * GET /api/compliance-enhanced/job/:jobId/checklist/status
 * Get compliance checklist completion status
 */
complianceEnhancedRouter.get(
  '/job/:jobId/checklist/status',
  [param('jobId').isString().notEmpty()],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { jobId } = req.params;

    const status = await isComplianceChecklistComplete(jobId);

    return res.json({
      data: status,
    });
  })
);

/**
 * GET /api/compliance-enhanced/report
 * Generate compliance report
 */
complianceEnhancedRouter.get(
  '/report',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate } = req.query;

    const report = await generateComplianceReport(
      startDate as Date | undefined,
      endDate as Date | undefined
    );

    routeLogger.info('Compliance report generated', {
      userId: req.user?.id,
    });

    return res.json({
      data: report,
    });
  })
);

/**
 * GET /api/compliance-enhanced/status-by-type
 * Get compliance status grouped by type
 */
complianceEnhancedRouter.get(
  '/status-by-type',
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const status = await getComplianceStatusByType();

    return res.json({
      data: status,
    });
  })
);

/**
 * GET /api/compliance-enhanced/alerts
 * Get compliance alerts
 */
complianceEnhancedRouter.get(
  '/alerts',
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

    const alerts = await getComplianceAlerts(warningDays, criticalDays);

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
 * POST /api/compliance-enhanced/alerts/send
 * Manually trigger compliance alerts (admin only)
 */
complianceEnhancedRouter.post(
  '/alerts/send',
  requireAdmin,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    await sendComplianceAlerts();

    routeLogger.info('Compliance alerts sent manually', {
      userId: req.user?.id,
    });

    return res.json({
      message: 'Compliance alerts sent',
    });
  })
);

/**
 * GET /api/compliance-enhanced/history/:complianceItemId
 * Get compliance history for an item
 */
complianceEnhancedRouter.get(
  '/history/:complianceItemId',
  [
    param('complianceItemId').isString().notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { complianceItemId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const history = await getComplianceHistory(complianceItemId, limit);

    return res.json({
      data: history,
      meta: {
        count: history.length,
      },
    });
  })
);

/**
 * GET /api/compliance-enhanced/history
 * Get all compliance history
 */
complianceEnhancedRouter.get(
  '/history',
  [
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('action').optional().isIn(['created', 'updated', 'renewed', 'expired', 'reminder_sent', 'document_attached', 'document_removed']),
    query('limit').optional().isInt({ min: 1, max: 500 }),
  ],
  validateRequest,
  handleRequest(async (req: AuthenticatedRequest, res: Response) => {
    const { startDate, endDate, action, limit } = req.query;

    const history = await getAllComplianceHistory({
      startDate: startDate as Date | undefined,
      endDate: endDate as Date | undefined,
      action: action as any,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    return res.json({
      data: history,
      meta: {
        count: history.length,
      },
    });
  })
);

export default complianceEnhancedRouter;

